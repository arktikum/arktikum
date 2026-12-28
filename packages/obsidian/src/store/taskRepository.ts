import type { BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { DependencyType, TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { TaskDependency, TaskMeta } from '@arktikum/arktikum-core'
import { App, Notice, TAbstractFile, TFile, TFolder } from 'obsidian'

import { findLinkedFile, getReferenceName } from '../domain/taskReference.ts'
import { DEFAULT_TASK_PROPERTIES, type TaskMetaPatch } from '../models/task.ts'
import { toDateText } from '../persistence/parse/dateText.ts'
import { parseTaskCategory, parseTaskMeta, stringifyTaskMeta, updateTaskMeta } from '../persistence/task.ts'

/** Characters that a file name or a link can't have. */
const FORBIDDEN_CHARACTERS = /[\\/:*?"<>|#^[\]]/g
/** File systems allow 255 bytes, and one character can take up to 4 of them. */
const MAX_NAME_LENGTH = 60

export interface ITaskRepository {
  /** Returns a free path for the note of a new task. */
  getNewTaskPath(folderPath: string, name: string): string
  /** Creates the note of a new task, or brings back a removed one. */
  addTask(task: BoardTaskInput): Promise<void>
  removeTask(taskId: TaskId): Promise<void>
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
    private readonly properties = DEFAULT_TASK_PROPERTIES,
    /** Content of removed notes by path. Has to live as long as the undo history. */
    private readonly removedNotes = new Map<string, string>()
  ) {}

  getNewTaskPath(folderPath: string, name: string): string {
    const { vault } = this._app
    const isRoot = folderPath === '' || folderPath === '/'
    const folder = isRoot ? vault.getRoot() : vault.getAbstractFileByPath(folderPath)
    const prefix = isRoot ? '' : `${folderPath}/`
    const paths = [
      ...(folder instanceof TFolder ? folder.children.map(({ path }) => path) : []),
      ...this.removedNotes.keys(),
    ]
    // Some file systems don't tell upper and lower case apart.
    const usedPaths = new Set(paths.map((path) => path.toLowerCase()))

    const baseName = toFileName(name)
    let path = `${prefix}${baseName}.md`
    for (let suffix = 2; usedPaths.has(path.toLowerCase()); suffix += 1) {
      path = `${prefix}${baseName} ${suffix}.md`
    }
    return path
  }

  async addTask({ id, name, columnId, startDate, endDate }: BoardTaskInput): Promise<void> {
    const path = String(id)
    const content = this.removedNotes.get(path)
    if (content !== undefined) {
      await this._app.vault.create(path, content)
      this.removedNotes.delete(path)
      return
    }

    const baseName = path.slice(path.lastIndexOf('/') + 1, -'.md'.length)
    const meta: TaskMeta = {
      name: name === baseName ? undefined : name,
      start: startDate === undefined ? undefined : toDateText(new Date(startDate)),
      end: endDate === undefined ? undefined : toDateText(new Date(endDate)),
      category: parseTaskCategory(columnId),
    }
    await this._app.vault.create(path, stringifyTaskMeta(meta, this.properties))
  }

  /** Deletes the note the way the user has chosen in Obsidian, usually by moving it to the trash. */
  async removeTask(taskId: TaskId): Promise<void> {
    const file = resolveMarkdownFile(this._app, taskId)
    if (file) {
      this.removedNotes.set(file.path, await this._app.vault.read(file))
      await this._app.fileManager.trashFile(file)
    }
  }

  async setTaskDates(taskId: TaskId, startDate: Date, endDate: Date): Promise<void> {
    await this.updateTaskMetaById(taskId, (meta) => {
      const isMilestone =
        meta.type === 'milestone' || (meta.type !== 'task' && meta.start !== undefined && meta.end === undefined)

      const newStart = toDateText(startDate)
      const newEnd = isMilestone ? undefined : toDateText(endDate)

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

function toFileName(name: string): string {
  const characters = Array.from(name.replace(FORBIDDEN_CHARACTERS, ' ').replace(/\s+/g, ' '))
  // A file with a dot at the start is hidden, and Windows doesn't allow a dot at the end.
  const fileName = characters
    .slice(0, MAX_NAME_LENGTH)
    .join('')
    .replace(/^[\s.]+|[\s.]+$/g, '')
  return fileName || 'Untitled'
}

function resolveMarkdownFile(app: App, taskId: TaskId): TFile | null {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  return file instanceof TFile && file.extension === 'md' ? file : null
}
