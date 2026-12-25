import type { TaskMeta } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { IDependencyInput } from '@arktikum/gantt-core'
import type { ITaskCategory } from '@arktikum/kanban-core'
import type { App, TFile } from 'obsidian'

import { addTime, parseDate } from '@arktikum/arktikum-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'

import type { ProjectGroup, ProjectItem, ProjectNote } from '../models/projectItem.ts'

import { getTags } from './tags.ts'
import { findLinkedFile, getReferenceName } from './taskReference.ts'

/** Tasks without dates are shown today. The dates are saved to the note only when the user drags the task. */
export function createBoardModel(
  app: App,
  name: string,
  items: readonly ProjectItem[],
  columns: ITaskCategory[]
): BoardModel {
  const tasks = items.map((item) => (item.type === 'group' ? toSummaryTask(item) : toTask(item)))
  return {
    name,
    columns,
    tags: getTags(items),
    tasks,
    dependencies: resolveDependencies(app, items),
    ...computeTimelineRange(tasks),
  }
}

/** Summary tasks have no Kanban card, so their categories don't count. */
export function getCategories(items: readonly ProjectItem[]): string[] {
  return items.flatMap((item) =>
    item.type === 'note' && item.meta.type !== 'summary' ? (item.meta.category ?? []) : []
  )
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
    tags: meta.tags,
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
