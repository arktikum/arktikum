import type { GanttFileMeta, KanbanColumn, TaskMeta } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { IDependencyInput } from '@arktikum/gantt-core'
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

interface ProjectGroup {
  type: 'group'
  id: string
  name: string
  parentId: string | null
}

interface ProjectNote {
  type: 'note'
  file: TFile
  meta: TaskMeta
  parentId: string | null
}

/** Groups and notes from top to bottom. */
export type ProjectItem = ProjectGroup | ProjectNote

interface ProjectContents {
  name: string
  items: readonly ProjectItem[]
  columns?: readonly KanbanColumn[]
  kanbanOrder?: readonly string[]
}

/**
 * Builds the board model for a project folder.
 *
 * Every subfolder becomes a summary task (the project folder itself is not shown), every markdown file becomes a task
 * (or milestone) driven by its frontmatter.
 */
export async function buildBoardModel(
  app: App,
  folderPath: string,
  order: readonly string[] = [],
  kanbanOrder: readonly string[] = [],
  columns: readonly KanbanColumn[] = DEFAULT_COLUMNS
): Promise<ProjectBoard> {
  const { vault } = app
  const folder = resolveFolder(vault, folderPath)
  const items: ProjectItem[] = []

  const collectChildren = async (current: TFolder, parentId: string | null): Promise<void> => {
    const children = current.children.filter(
      (child): child is TFile | TFolder =>
        child instanceof TFolder || (child instanceof TFile && child.extension === 'md')
    )
    const subfolders = children.filter((child) => child instanceof TFolder)
    const files = children.filter((child) => child instanceof TFile)

    for (const child of sortByTaskOrder([...subfolders, ...files], order, folder.path)) {
      if (child instanceof TFolder) {
        items.push({ type: 'group', id: child.path, name: child.name, parentId })
        await collectChildren(child, child.path)
      } else {
        const meta = parseTaskMeta(await vault.cachedRead(child), child.basename)
        items.push({ type: 'note', file: child, meta, parentId })
      }
    }
  }

  await collectChildren(folder, null)

  return createProjectBoard(app, {
    name: folder.path === vault.getRoot().path ? vault.getName() : folder.name,
    items,
    columns,
    kanbanOrder: toVaultPaths(kanbanOrder, folder.path),
  })
}

/**
 * The Kanban column comes from the task's category; tasks without one are unassigned and shown in the sidebar.
 * A category without a column gets a new one.
 * Tasks without dates are shown today. The dates are saved to the note only when the user drags the task.
 */
export function createProjectBoard(
  app: App,
  { name, items, columns: projectColumns = DEFAULT_COLUMNS, kanbanOrder }: ProjectContents
): ProjectBoard {
  const tasks = items.map((item) => (item.type === 'group' ? toSummaryTask(item) : toTask(item)))

  // Summary tasks have no Kanban card, so they don't need a column.
  const usedColumnIds = tasks.filter((task) => task.type !== 'summary').map((task) => String(task.columnId))
  const columns = addMissingColumns(projectColumns, usedColumnIds)

  const model: BoardModel = {
    name,
    columns: toBoardColumns(columns),
    tasks,
    dependencies: resolveDependencies(app, items),
    kanbanOrder,
    ...computeTimelineRange(tasks),
  }
  return { model, columns }
}

function toSummaryTask({ id, name, parentId }: ProjectGroup): BoardTaskInput {
  return { id, name, type: 'summary', parentId }
}

function toTask({ file, meta, parentId }: ProjectNote): BoardTaskInput {
  const type = meta.type ?? (meta.start !== undefined && meta.end === undefined ? 'milestone' : 'task')
  const start = meta.start !== undefined ? parseDate(meta.start) : undefined
  const end = meta.end !== undefined ? parseDate(meta.end) : undefined
  const task = {
    id: file.path,
    name: getTaskName(file, meta),
    type,
    parentId,
    columnId: meta.category ?? UNASSIGNED_CATEGORY_ID,
  }

  switch (type) {
    case 'summary':
      return task
    case 'milestone':
      return { ...task, startDate: start ?? getToday() }
    case 'task':
      return { ...task, ...resolveTaskDates(start, end), progress: meta.progress ?? 0 }
  }
}

function resolveDependencies(app: App, items: readonly ProjectItem[]): IDependencyInput[] {
  const notes = items.filter((item) => item.type === 'note')
  const groups = items.filter((item) => item.type === 'group')
  const notePaths = new Set(notes.map(({ file }) => file.path))

  const nameToId = new Map(notes.map(({ file, meta }) => [getTaskName(file, meta).toLowerCase(), file.path]))
  const basenameToId = new Map(notes.map(({ file }) => [file.basename.toLowerCase(), file.path]))
  const groupNameToId = new Map(groups.map((group) => [group.name.toLowerCase(), group.id]))

  const resolveReference = (reference: string, sourcePath: string): string | undefined => {
    const linkedFile = findLinkedFile(app, reference, sourcePath)
    if (linkedFile) {
      return notePaths.has(linkedFile.path) ? linkedFile.path : undefined
    }
    const name = getReferenceName(reference)
    return nameToId.get(name) ?? basenameToId.get(name) ?? groupNameToId.get(name)
  }

  const dependencies = new Map<string, IDependencyInput>()
  for (const { file, meta } of notes) {
    const successorId = file.path
    for (const { name, type, lag } of meta.depends ?? []) {
      const predecessorId = resolveReference(name, successorId)
      const key = `${predecessorId}\n${successorId}`
      if (predecessorId !== undefined && predecessorId !== successorId && !dependencies.has(key)) {
        dependencies.set(key, { predecessorId, successorId, type, lag })
      }
    }
  }
  return [...dependencies.values()]
}

function getTaskName(file: TFile, meta: TaskMeta): string {
  return meta.name || file.basename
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
