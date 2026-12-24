import type { DependencyType, TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { TaskMeta } from '@arktikum/arktikum-core'
import { App, Notice, TFile, TFolder } from 'obsidian'

import { parseTaskCategory, parseTaskMeta, type TaskMetaPatch, updateTaskMeta } from '../persistence/task.ts'

export interface ITaskRepository {
  setTaskDates(taskId: TaskId, startDate: Date, endDate: Date): Promise<void>
  setProgress(taskId: TaskId, progress: number): Promise<void>
  setCategory(taskId: TaskId, categoryId: CategoryId): Promise<void>
  setDependency(predecessorId: TaskId, successorId: TaskId, type: DependencyType): Promise<void>
  removeDependency(predecessorId: TaskId, successorId: TaskId): Promise<void>
}

export class TaskRepository implements ITaskRepository {
  constructor(private readonly _app: App) {}

  async setTaskDates(taskId: TaskId, startDate: Date, endDate: Date): Promise<void> {
    await updateTaskMetaById(this._app, taskId, (meta) => {
      const isMilestone =
        meta.type === 'milestone' || (meta.type !== 'task' && meta.start !== undefined && meta.end === undefined)

      const newStart = toDateString(startDate)
      const newEnd = isMilestone ? undefined : toDateString(endDate)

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
    await updateTaskMetaById(this._app, taskId, () => ({ progress }))
  }

  /** Removes the category from the note when the task becomes unassigned. */
  async setCategory(taskId: TaskId, categoryId: CategoryId): Promise<void> {
    await updateTaskMetaById(this._app, taskId, () => ({ category: parseTaskCategory(categoryId) }))
  }

  async setDependency(predecessorId: TaskId, successorId: TaskId, type: DependencyType): Promise<void> {
    const successor = resolveMarkdownFile(this._app, successorId)
    if (!successor) {
      new Notice('Arktikum: dependencies can only be written to task files')
      return
    }

    const predecessorName = await this.resolveTaskNames(predecessorId)
    if (predecessorName === null) {
      new Notice('Arktikum: dependencies must be drawn from a task or folder')
      return
    }

    await updateTaskMeta(this._app, successor, (meta) => {
      const name = predecessorName.taskName ?? predecessorName.fileName
      const dependency = {
        name: name,
        type,
        lag: 0,
      }

      return {
        depends: [dependency, ...(meta.depends ?? []).filter((item) => item.name.toLowerCase() !== name.toLowerCase())],
        dependencies: undefined,
      }
    })
  }

  async removeDependency(predecessorId: TaskId, successorId: TaskId): Promise<void> {
    const predecessorNames = await this.resolveTaskNames(predecessorId)
    if (predecessorNames === null) {
      return
    }

    await updateTaskMetaById(this._app, successorId, (meta) => {
      const lowerNames = new Set([
        (predecessorNames.taskName ?? predecessorNames.fileName).toLowerCase(),
        predecessorNames.fileName.toLowerCase(),
      ])
      return {
        depends: meta.depends?.filter((item) => !lowerNames.has(item.name.toLowerCase())),
        dependencies: undefined,
      }
    })
  }
  private async resolveTaskNames(taskId: TaskId): Promise<{ taskName?: string; fileName: string } | null> {
    const file = this._app.vault.getAbstractFileByPath(String(taskId))
    if (file instanceof TFolder) {
      return { fileName: file.name }
    }
    if (file instanceof TFile && file.extension === 'md') {
      const content = await this._app.vault.read(file)
      const meta = parseTaskMeta(content, file.basename)
      return {
        taskName: meta.name,
        fileName: file.basename,
      }
    }
    return null
  }
}

async function updateTaskMetaById(
  app: App,
  taskId: TaskId,
  update: (current: TaskMeta) => TaskMetaPatch | null
): Promise<void> {
  const file = resolveMarkdownFile(app, taskId)
  if (!file) {
    return
  }

  await updateTaskMeta(app, file, update)
}

function resolveMarkdownFile(app: App, taskId: TaskId): TFile | null {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  return file instanceof TFile && file.extension === 'md' ? file : null
}

function toDateString(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
