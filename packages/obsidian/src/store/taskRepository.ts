import type { DependencyType, TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { addTime, parseDate, TaskDependency, TaskMeta } from '@arktikum/arktikum-core'
import { App, Notice, TAbstractFile, TFile } from 'obsidian'

import { findLinkedFile, getReferenceName } from '../domain/taskReference.ts'
import { DEFAULT_TASK_PROPERTIES, type TaskMetaPatch } from '../models/task.ts'
import { toDateText } from '../persistence/parse/dateText.ts'
import { parseTaskCategory, parseTaskMeta, updateTaskMeta } from '../persistence/task.ts'

export interface ITaskRepository {
  setTaskDates(taskId: TaskId, startDate: Date, endDate: Date): Promise<void>
  setProgress(taskId: TaskId, progress: number): Promise<void>
  setCategory(taskId: TaskId, categoryId: CategoryId): Promise<void>
  /** The lag is in days. */
  setDependency(predecessorId: TaskId, successorId: TaskId, type: DependencyType, lag?: number): Promise<void>
  removeDependency(predecessorId: TaskId, successorId: TaskId): Promise<void>
}

export class TaskRepository implements ITaskRepository {
  constructor(
    private readonly _app: App,
    private readonly properties = DEFAULT_TASK_PROPERTIES
  ) {}

  async setTaskDates(taskId: TaskId, startDate: Date, endDate: Date): Promise<void> {
    await this.updateTaskMetaById(taskId, (meta) => {
      const isMilestone =
        meta.type === 'milestone' || (meta.type !== 'task' && meta.start !== undefined && meta.end === undefined)

      const newStart = toDateText(startDate, meta.start)
      const newEnd = isMilestone ? undefined : toEndText(startDate, endDate, meta)

      if (meta.start === newStart && (isMilestone ? meta.end === undefined : meta.end === newEnd)) {
        return null
      }

      return {
        start: newStart,
        end: newEnd,
      }
    })
  }

  async setProgress(taskId: TaskId, progress: number): Promise<void> {
    await this.updateTaskMetaById(taskId, () => ({ progress }))
  }

  /** Removes the category from the note when the task becomes unassigned. */
  async setCategory(taskId: TaskId, categoryId: CategoryId): Promise<void> {
    await this.updateTaskMetaById(taskId, () => ({ category: parseTaskCategory(categoryId) }))
  }

  async setDependency(predecessorId: TaskId, successorId: TaskId, type: DependencyType, lag = 0): Promise<void> {
    const successor = resolveMarkdownFile(this._app, successorId)
    if (!successor) {
      new Notice('Arktikum: dependencies can only be written to task files')
      return
    }

    const predecessor = this._app.vault.getAbstractFileByPath(String(predecessorId))
    if (!predecessor) {
      new Notice('Arktikum: dependencies must be drawn from a task or folder')
      return
    }

    const isPredecessor = await this.createReferenceMatcher(predecessor, successor.path)
    await this.updateTaskMetaById(successorId, (meta) => {
      const depends = meta.depends ?? []
      const name = depends.find(isPredecessor)?.name ?? this.createReference(predecessor, successor.path)
      return {
        depends: [{ name, type, lag }, ...depends.filter((item) => !isPredecessor(item))],
      }
    })
  }

  async removeDependency(predecessorId: TaskId, successorId: TaskId): Promise<void> {
    const predecessor = this._app.vault.getAbstractFileByPath(String(predecessorId))
    if (!predecessor) {
      return
    }

    const isPredecessor = await this.createReferenceMatcher(predecessor, String(successorId))
    await this.updateTaskMetaById(successorId, (meta) => ({
      depends: meta.depends?.filter((item) => !isPredecessor(item)),
    }))
  }

  private async updateTaskMetaById(taskId: TaskId, update: (current: TaskMeta) => TaskMetaPatch | null): Promise<void> {
    const file = resolveMarkdownFile(this._app, taskId)
    if (file) {
      await updateTaskMeta(this._app, file, update, this.properties)
    }
  }

  /** Folders can't be linked in Obsidian, so they are referenced by name. */
  private createReference(task: TAbstractFile, sourcePath: string): string {
    return task instanceof TFile ? `[[${this._app.metadataCache.fileToLinktext(task, sourcePath)}]]` : task.name
  }

  private async createReferenceMatcher(
    task: TAbstractFile,
    sourcePath: string
  ): Promise<(dependency: TaskDependency) => boolean> {
    const names = await this.resolveTaskNames(task)
    return ({ name }) => {
      const linkedFile = findLinkedFile(this._app, name, sourcePath)
      return linkedFile ? linkedFile.path === task.path : names.includes(getReferenceName(name))
    }
  }

  private async resolveTaskNames(task: TAbstractFile): Promise<string[]> {
    if (!(task instanceof TFile)) {
      return [task.name.toLowerCase()]
    }
    const { name } = parseTaskMeta(await this._app.vault.read(task), task.basename)
    return [name ?? task.basename, task.basename].map((item) => item.toLowerCase())
  }
}

/** A task that was made shorter than a day must not end before it starts. */
function toEndText(startDate: Date, endDate: Date, meta: TaskMeta): string {
  const end = toDateText(endDate, meta.end)
  const isTooShort = endDate > startDate && parseDate(end) <= parseDate(toDateText(startDate, meta.start))
  return isTooShort ? toDateText(addTime(parseDate(end), 1, 'd'), meta.end) : end
}

function resolveMarkdownFile(app: App, taskId: TaskId): TFile | null {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  return file instanceof TFile && file.extension === 'md' ? file : null
}
