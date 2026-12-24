import type { GanttFileMeta, KanbanColumn } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependencyInput } from '@arktikum/gantt-core'
import type { App, Vault } from 'obsidian'

import { addTime, parseDate } from '@arktikum/arktikum-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { TFile, TFolder } from 'obsidian'

import { addMissingColumns, DEFAULT_COLUMNS, toBoardColumns } from './kanbanColumns.ts'
import { parseTaskMeta } from './persistence/task.ts'
import { sortByTaskOrder, toVaultPaths } from './taskOrder.ts'
import { findLinkedFile, getReferenceName } from './taskReference.ts'

export interface ProjectBoard {
  model: BoardModel
  /** The given columns, plus the ones that were only found in tasks. */
  columns: readonly KanbanColumn[]
}

interface PendingDependency {
  predecessorRef: string
  successorId: string
  type: DependencyType
  lag: number
}

/**
 * Builds the board model for a project folder.
 *
 * Every subfolder becomes a summary task (the project folder itself is not shown), every markdown file becomes a task
 * (or milestone) driven by its frontmatter. The Kanban column comes from the
 * task's category; tasks without one are unassigned and shown in the sidebar.
 * A category without a column gets a new one.
 * Typed dependencies come from task frontmatter.
 * Tasks without dates are shown today. The dates are saved to the note only when the user drags the task.
 */
export async function buildBoardModel(
  app: App,
  folderPath: string,
  order: readonly string[] = [],
  kanbanOrder: readonly string[] = [],
  projectColumns: readonly KanbanColumn[] = DEFAULT_COLUMNS
): Promise<ProjectBoard> {
  const { vault } = app
  const folder = resolveFolder(vault, folderPath)
  const projectName = folder.path === vault.getRoot().path ? vault.getName() : folder.name

  const tasks: BoardTaskInput[] = []
  const pendingDependencies: PendingDependency[] = []
  const nameToId = new Map<string, string>()
  const basenameToId = new Map<string, string>()
  const folderNameToId = new Map<string, string>()

  const collectFolder = async (current: TFolder, parentId: string | null): Promise<void> => {
    folderNameToId.set(current.name.toLowerCase(), current.path)
    tasks.push({ id: current.path, name: current.name, type: 'summary', parentId })
    await collectChildren(current, current.path)
  }

  const collectChildren = async (current: TFolder, parentId: string | null): Promise<void> => {
    const subfolders: TFolder[] = []
    const files: TFile[] = []
    for (const child of current.children) {
      if (child instanceof TFolder) {
        subfolders.push(child)
      } else if (child instanceof TFile && child.extension === 'md') {
        files.push(child)
      }
    }

    for (const child of sortByTaskOrder([...subfolders, ...files], order, folder.path)) {
      if (child instanceof TFolder) {
        await collectFolder(child, parentId)
      } else {
        await collectFile(child, parentId)
      }
    }
  }

  const collectFile = async (file: TFile, parentId: string | null): Promise<void> => {
    const content = await vault.cachedRead(file)
    const meta = parseTaskMeta(content, file.basename)

    const id = file.path
    const name = meta.name || file.basename
    const columnId = meta.category ?? UNASSIGNED_CATEGORY_ID
    const type = meta.type ?? (meta.start !== undefined && meta.end === undefined ? 'milestone' : 'task')

    nameToId.set(name.toLowerCase(), id)
    basenameToId.set(file.basename.toLowerCase(), id)

    const start = meta.start !== undefined ? parseDate(meta.start) : undefined
    const end = meta.end !== undefined ? parseDate(meta.end) : undefined

    if (type === 'summary') {
      tasks.push({ id, name, type: 'summary', parentId, columnId })
    } else if (type === 'milestone') {
      tasks.push({ id, name, type: 'milestone', startDate: start ?? getToday(), parentId, columnId })
    } else {
      tasks.push({
        id,
        name,
        type: 'task',
        ...resolveTaskDates(start, end),
        progress: meta.progress ?? 0,
        parentId,
        columnId,
      })
    }

    for (const dependency of meta.depends ?? meta.dependencies ?? []) {
      pendingDependencies.push({
        predecessorRef: dependency.name,
        successorId: id,
        type: dependency.type,
        lag: dependency.lag,
      })
    }
  }

  await collectChildren(folder, null)

  const taskIds = new Set(tasks.map((task) => task.id))
  const resolveRef = (ref: string, sourcePath: string): string | undefined => {
    const linkedFile = findLinkedFile(app, ref, sourcePath)
    if (linkedFile) {
      return taskIds.has(linkedFile.path) ? linkedFile.path : undefined
    }
    const name = getReferenceName(ref)
    return nameToId.get(name) ?? basenameToId.get(name) ?? folderNameToId.get(name)
  }

  const dependencies = new Map<string, IDependencyInput>()
  for (const { predecessorRef, successorId, type, lag } of pendingDependencies) {
    const predecessorId = resolveRef(predecessorRef, successorId)
    const key = `${predecessorId}\n${successorId}`
    if (predecessorId !== undefined && predecessorId !== successorId && !dependencies.has(key)) {
      dependencies.set(key, { predecessorId, successorId, type, lag })
    }
  }

  // Summary tasks have no Kanban card, so they don't need a column.
  const usedColumnIds = tasks.filter((task) => task.type !== 'summary').map((task) => String(task.columnId))
  const columns = addMissingColumns(projectColumns, usedColumnIds)

  const { start, end } = computeTimelineRange(tasks)
  const model: BoardModel = {
    name: projectName,
    columns: toBoardColumns(columns),
    tasks,
    dependencies: [...dependencies.values()],
    kanbanOrder: toVaultPaths(kanbanOrder, folder.path),
    start,
    end,
  }
  return { model, columns }
}

function resolveTaskDates(start: Date | undefined, end: Date | undefined): { startDate: Date; endDate: Date } {
  const startDate = start ?? (end ? addTime(end, -1, 'd') : getToday())
  return { startDate, endDate: end ?? addTime(startDate, 1, 'd') }
}

/** The user's current day at midnight UTC, like the dates parsed from notes. */
function getToday(): Date {
  const now = new Date()
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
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
 * Resolves the project folder a `.project` marker file points at.
 * Defaults to the folder containing the marker file.
 */
export function resolveProjectFolder(file: TFile, meta: GanttFileMeta): string {
  if (meta.folder !== undefined) {
    return meta.folder.replace(/^\/+|\/+$/g, '')
  }
  return file.parent?.path ?? ''
}
