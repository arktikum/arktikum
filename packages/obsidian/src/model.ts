import type { GanttFileMeta, TaskDependency, TaskMeta } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependencyInput, TimeScaleUnit } from '@arktikum/gantt-core'
import type { CategoryId, ITaskCategory } from '@arktikum/kanban-core'
import type { Vault } from 'obsidian'

import { addTime, parseDate } from '@arktikum/arktikum-core'
import { parseYaml, TFile, TFolder } from 'obsidian'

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
export async function buildBoardModel(vault: Vault, folderPath: string): Promise<BoardModel> {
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

    for (const child of subfolders) {
      const childColumnId = isRoot ? child.path : columnId
      if (isRoot) {
        registerColumn(child.path, child.name)
      }
      await collectFolder(child, folderId, false, childColumnId)
    }

    for (const file of files) {
      const fileColumnId = (isRoot ? UNASSIGNED_COLUMN_ID : columnId) ?? UNASSIGNED_COLUMN_ID
      if (fileColumnId === UNASSIGNED_COLUMN_ID) {
        registerColumn(UNASSIGNED_COLUMN_ID, 'Unassigned')
      }
      await collectFile(file, folderId, fileColumnId)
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
      tasks.push({ id, name, type: 'task', startDate: start, endDate: end, progress: meta.progress ?? 0, parentId, columnId })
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

export function parseTaskMeta(content: string, basename: string): TaskMeta {
  const yaml = extractFrontmatter(content)
  if (yaml === null) {
    return { name: basename }
  }

  const parsed = parseYaml(yaml) as Record<string, unknown> | null
  if (!parsed || typeof parsed !== 'object') {
    return { name: basename }
  }

  return {
    name: asString(parsed['name']) ?? basename,
    start: asString(parsed['start']),
    end: asString(parsed['end']),
    progress: asNumber(parsed['progress']),
    type: asTaskType(parsed['type']),
    depends: parseDependencyRefs(parsed['depends'] ?? parsed['dependencies']),
    dependencies: undefined,
  }
}

function extractFrontmatter(content: string): string | null {
  if (!/^---\r?\n/.test(content)) {
    return null
  }

  const end = content.indexOf('\n---', 3)
  if (end === -1) {
    return null
  }

  return content.slice(content.indexOf('\n') + 1, end).trim()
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

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined
}

function asNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(100, value))
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : undefined
  }
  return undefined
}

function asTaskType(value: unknown): TaskMeta['type'] {
  if (value === 'task' || value === 'milestone' || value === 'summary') {
    return value
  }
  return undefined
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter((item) => item.trim() !== '')
  }
  const single = asString(value)
  return single !== undefined ? [single] : []
}

function asZoom(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
  }
  return undefined
}

function asTimeScaleUnit(value: unknown): TimeScaleUnit | undefined {
  if (typeof value === 'string') {
    const lower = value.toLowerCase() as TimeScaleUnit
    if ((['hour', 'day', 'week', 'month', 'quarter', 'year'] as readonly string[]).includes(lower)) {
      return lower
    }
  }
  return undefined
}

function parseDependencyRefs(value: unknown): TaskDependency[] {
  return asStringArray(value)
    .map(parseDependencyRef)
    .filter((dependency) => dependency.name !== '')
}

function parseDependencyRef(value: string): TaskDependency {
  const match = /^\s*(.+?)\s*(?:\[\s*(FS|SS|FF|SF)\s*\])?\s*$/i.exec(value)
  if (!match) {
    return { name: value.trim(), type: 'FS', lag: 0 }
  }
  return {
    name: (match[1] ?? '').trim(),
    type: (match[2]?.toUpperCase() as DependencyType | undefined) ?? 'FS',
    lag: 0,
  }
}

/**
 * Parses the frontmatter of a `.gantt` marker file.
 */
export function parseGanttFileMeta(content: string): GanttFileMeta {
  const yaml = extractFrontmatter(content)
  if (yaml === null) {
    return {}
  }

  const parsed = parseYaml(yaml) as Record<string, unknown> | null
  if (!parsed || typeof parsed !== 'object') {
    return {}
  }

  return {
    folder: asString(parsed['folder']),
    zoom: asZoom(parsed['zoom']),
    unit: asTimeScaleUnit(parsed['unit']),
  }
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
