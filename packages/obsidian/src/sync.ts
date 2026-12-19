import type { DependencyType, TaskId } from '@arktikum/gantt-core'
import type { App } from 'obsidian'

import { Notice, TFile, TFolder } from 'obsidian'

import { parseTaskMeta } from './model'

/**
 * Writes dragged task dates back to the task's markdown frontmatter.
 */
export async function syncTaskDates(app: App, taskId: TaskId, startDate: Date, endDate: Date): Promise<void> {
  try {
    const file = resolveMarkdownFile(app, taskId)
    if (!file) {
      return
    }

    const content = await app.vault.cachedRead(file)
    const meta = parseTaskMeta(content, file.basename)
    const isMilestone = meta.type === 'milestone' || (meta.type !== 'task' && meta.end === undefined)

    const newStart = toDateString(startDate)
    const newEnd = isMilestone ? undefined : toDateString(endDate)

    // A click without an actual drag fires onTaskDragEnd with unchanged dates.
    if (meta.start === newStart && (isMilestone ? meta.end === undefined : meta.end === newEnd)) {
      return
    }

    await app.fileManager.processFrontMatter(file, (frontmatter) => {
      frontmatter['start'] = newStart
      if (isMilestone) {
        delete frontmatter['end']
      } else {
        frontmatter['end'] = newEnd
      }
    })
  } catch (error) {
    new Notice(`Gantt: failed to save dates — ${errorMessage(error)}`)
  }
}

/**
 * Writes a newly drawn dependency to the successor task's `depends`
 * frontmatter, preserving its type with an optional `[TYPE]` suffix.
 */
export async function syncDependency(
  app: App,
  predecessorId: TaskId,
  successorId: TaskId,
  type: DependencyType
): Promise<void> {
  try {
    const successor = resolveMarkdownFile(app, successorId)
    if (!successor) {
      new Notice('Gantt: dependencies can only be written to task files')
      return
    }

    const predecessorName = await resolveTaskName(app, predecessorId)
    if (predecessorName === null) {
      new Notice('Gantt: dependencies must be drawn from a task or folder')
      return
    }

    await upsertTaskDependency(app, successor, predecessorName, type)
    new Notice(`Gantt: saved dependency → ${predecessorName}`)
  } catch (error) {
    new Notice(`Gantt: failed to save dependency — ${errorMessage(error)}`)
  }
}

/**
 * Removes a deleted dependency from the successor task's `depends` frontmatter.
 */
export async function syncDependencyRemoval(app: App, predecessorId: TaskId, successorId: TaskId): Promise<void> {
  try {
    const predecessorNames = await resolvePredecessorNames(app, predecessorId)
    if (predecessorNames.length === 0) {
      return
    }

    await removeDependencyFromTask(app, successorId, predecessorNames)
    new Notice(`Gantt: removed dependency → ${predecessorNames[0]}`)
  } catch (error) {
    new Notice(`Gantt: failed to remove dependency — ${errorMessage(error)}`)
  }
}

async function upsertTaskDependency(
  app: App,
  successor: TFile,
  predecessorName: string,
  type: DependencyType
): Promise<void> {
  await app.fileManager.processFrontMatter(successor, (frontmatter) => {
    const depends = asStringArray(frontmatter['depends'] ?? frontmatter['dependencies'])
    const lowerName = predecessorName.toLowerCase()
    const next = depends.filter((item) => dependencyRefName(item).toLowerCase() !== lowerName)
    next.push(withTypeSuffix(predecessorName, type))

    frontmatter['depends'] = next
    delete frontmatter['dependencies']
  })
}

async function removeDependencyFromTask(
  app: App,
  successorId: TaskId,
  predecessorNames: readonly string[]
): Promise<void> {
  const successor = resolveMarkdownFile(app, successorId)
  if (!successor) {
    return
  }

  const lowerNames = new Set(predecessorNames.map((name) => name.toLowerCase()))

  await app.fileManager.processFrontMatter(successor, (frontmatter) => {
    const depends = asStringArray(frontmatter['depends'] ?? frontmatter['dependencies'])
    const next = depends.filter((item) => !lowerNames.has(dependencyRefName(item).toLowerCase()))

    if (next.length > 0) {
      frontmatter['depends'] = next
      delete frontmatter['dependencies']
    } else {
      delete frontmatter['depends']
      delete frontmatter['dependencies']
    }
  })
}

function resolveMarkdownFile(app: App, taskId: TaskId): TFile | null {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  return file instanceof TFile && file.extension === 'md' ? file : null
}

async function resolveTaskName(app: App, taskId: TaskId): Promise<string | null> {
  const names = await resolvePredecessorNames(app, taskId)
  return names[0] ?? null
}

async function resolvePredecessorNames(app: App, taskId: TaskId): Promise<string[]> {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  if (file instanceof TFolder) {
    return [file.name]
  }
  if (file instanceof TFile && file.extension === 'md') {
    const content = await app.vault.read(file)
    const meta = parseTaskMeta(content, file.basename)
    const preferred = meta.name ?? file.basename
    const names = [preferred]
    if (file.basename.toLowerCase() !== preferred.toLowerCase()) {
      names.push(file.basename)
    }
    return names
  }
  return []
}

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter((item) => item.trim() !== '')
  }
  if (typeof value === 'string' && value.trim() !== '') {
    return [value.trim()]
  }
  return []
}

function dependencyRefName(value: string): string {
  return value.replace(/\s*\[\s*(FS|SS|FF|SF)\s*\]\s*$/i, '').trim()
}

function withTypeSuffix(name: string, type: DependencyType): string {
  return type === 'FS' ? name : `${name} [${type}]`
}

function toDateString(date: Date): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
