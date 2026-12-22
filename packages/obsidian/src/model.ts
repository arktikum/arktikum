import type { GanttFileMeta } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependencyInput } from '@arktikum/gantt-core'
import type { CategoryId, ITaskCategory } from '@arktikum/kanban-core'
import type { Vault } from 'obsidian'

import { addTime, parseDate } from '@arktikum/arktikum-core'
import { TFile, TFolder } from 'obsidian'

import { parseTaskMeta } from './persistence/task.ts'
import { sortByTaskOrder } from './taskOrder.ts'

interface PendingDependency {
  predecessorRef: string
  successorRef: string
  type: DependencyType
  lag: number
}

const UNASSIGNED_COLUMN_ID = 'unassigned'

const COLUMN_COLORS = ['#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#14b8a6', '#f97316']

/**
 * Builds the board model for a project folder.
 *
 * Every folder becomes a summary task, every markdown file becomes a task
 * (or milestone) driven by its frontmatter. Top-level subfolders become Kanban
 * columns; files directly in the project root land in the "Unassigned" column.
 * Typed dependencies come from task frontmatter.
 */
export async function buildBoardModel(
  vault: Vault,
  folderPath: string,
  order: readonly string[] = []
): Promise<BoardModel> {
  const folder = resolveFolder(vault, folderPath)
  const projectName = folder.path === vault.getRoot().path ? vault.getName() : folder.name

  const columns: ITaskCategory[] = []
  const tasks: BoardTaskInput[] = []
  const pendingDependencies: PendingDependency[] = []
  const nameToId = new Map<string, string>()
  const basenameToId = new Map<string, string>()
  const folderNameToId = new Map<string, string>()

  const registerColumn = (id: string, title: string): void => {
    if (columns.some((column) => column.id === id)) {
      return
    }
    columns.push({ id, title, color: COLUMN_COLORS[columns.length % COLUMN_COLORS.length] ?? '#8b5cf6' })
  }

  const collectFolder = async (
    current: TFolder,
    parentId: string | null,
    isRoot: boolean,
    columnId: CategoryId | null
  ): Promise<void> => {
    const folderId = current.path
    const folderName = isRoot ? projectName : current.name
    folderNameToId.set(folderName.toLowerCase(), folderId)
    tasks.push({ id: folderId, name: folderName, type: 'summary', parentId })

    const subfolders: TFolder[] = []
    const files: TFile[] = []
    for (const child of current.children) {
      if (child instanceof TFolder) {
        subfolders.push(child)
      } else if (child instanceof TFile && child.extension === 'md') {
        files.push(child)
      }
    }

    // Columns are registered before sorting, so the task order doesn't affect the Kanban columns.
    if (isRoot) {
      subfolders.forEach((child) => registerColumn(child.path, child.name))
      if (files.length > 0) {
        registerColumn(UNASSIGNED_COLUMN_ID, 'Unassigned')
      }
    }

    for (const child of sortByTaskOrder([...subfolders, ...files], order, folder.path)) {
      if (child instanceof TFolder) {
        await collectFolder(child, folderId, false, isRoot ? child.path : columnId)
      } else {
        await collectFile(child, folderId, columnId ?? UNASSIGNED_COLUMN_ID)
      }
    }
  }

  const collectFile = async (file: TFile, parentId: string, columnId: CategoryId): Promise<void> => {
    const content = await vault.cachedRead(file)
    const meta = parseTaskMeta(content, file.basename)

    const id = file.path
    const name = meta.name || file.basename
    const type = meta.type ?? (meta.start !== undefined && meta.end === undefined ? 'milestone' : 'task')

    nameToId.set(name.toLowerCase(), id)
    basenameToId.set(file.basename.toLowerCase(), id)

    const start = meta.start !== undefined ? parseDate(meta.start) : undefined
    const end = meta.end !== undefined ? parseDate(meta.end) : undefined

    if (type === 'summary') {
      tasks.push({ id, name, type: 'summary', parentId, columnId })
    } else if (type === 'milestone') {
      tasks.push({ id, name, type: 'milestone', startDate: start, parentId, columnId })
    } else {
      tasks.push({
        id,
        name,
        type: 'task',
        startDate: start,
        endDate: end,
        progress: meta.progress ?? 0,
        parentId,
        columnId,
      })
    }

    for (const dependency of meta.depends ?? meta.dependencies ?? []) {
      pendingDependencies.push({
        predecessorRef: dependency.name,
        successorRef: name,
        type: dependency.type,
        lag: dependency.lag,
      })
    }
  }

  await collectFolder(folder, null, true, null)

  const resolveRef = (ref: string): string | undefined =>
    nameToId.get(ref.toLowerCase()) ?? basenameToId.get(ref.toLowerCase()) ?? folderNameToId.get(ref.toLowerCase())

  const dependencies: IDependencyInput[] = []
  for (const pending of pendingDependencies) {
    const predecessorId = resolveRef(pending.predecessorRef)
    const successorId = resolveRef(pending.successorRef)
    if (predecessorId !== undefined && successorId !== undefined && predecessorId !== successorId) {
      dependencies.push({ predecessorId, successorId, type: pending.type, lag: pending.lag })
    }
  }

  const { start, end } = computeTimelineRange(tasks)
  return { name: projectName, columns, tasks, dependencies, start, end }
}

function computeTimelineRange(tasks: readonly BoardTaskInput[]): { end?: Date; start?: Date } {
  const dates = tasks.flatMap((task) => {
    const start = toDateOrNull(task.startDate)
    const end =
      toDateOrNull(task.endDate) ??
      (start !== null && task.duration !== undefined ? addTime(start, task.duration, 'd') : null)
    return [start, end].filter((date): date is Date => date !== null)
  })

  if (dates.length === 0) {
    return {}
  }

  const times = dates.map((date) => date.getTime())
  // Add a month of breathing room before the first task and after the last one.
  const start = addTime(new Date(Math.min(...times)), -1, 'm')
  const end = addTime(new Date(Math.max(...times)), 1, 'm')
  return { start, end }
}

function toDateOrNull(value: Date | number | string | undefined): Date | null {
  if (value === undefined) {
    return null
  }
  if (value instanceof Date) {
    return value
  }

  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function resolveFolder(vault: Vault, path: string): TFolder {
  const folder = path === '' || path === '/' ? vault.getRoot() : vault.getAbstractFileByPath(path)
  if (folder instanceof TFolder) {
    return folder
  }
  throw new Error(`Folder not found: ${path}`)
}

/**
 * Resolves the project folder a `.gantt` marker file points at.
 * Defaults to the folder containing the marker file.
 */
export function resolveProjectFolder(file: TFile, meta: GanttFileMeta): string {
  if (meta.folder !== undefined) {
    return meta.folder.replace(/^\/+|\/+$/g, '')
  }
  return file.parent?.path ?? ''
}
