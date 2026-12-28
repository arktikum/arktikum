import { TaskMeta } from '@arktikum/arktikum-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { App, stringifyYaml, TFile } from 'obsidian'

import { DEFAULT_TASK_PROPERTIES, type TaskMetaPatch, type TaskProperties } from '../models/task.ts'
import { shiftDay } from './parse/dateText.ts'
import { parseDependencies, updateDependencies } from './parse/dependency.ts'
import { parseFrontmatter, updateFrontmatterFromState } from './parse/frontmatter.ts'
import { asId, asNumber, asString } from './parse/primitives.ts'

export async function updateTaskMeta(
  app: App,
  file: TFile,
  update: (current: TaskMeta) => TaskMetaPatch | null,
  properties = DEFAULT_TASK_PROPERTIES
): Promise<void> {
  await updateFrontmatterFromState(app, file, (current) => {
    const patch = update(parseTaskMetaFromRecord(current, properties))
    return patch === null ? null : toFrontmatter(patch, properties, current)
  })
}

/** The content of a new note. */
export function stringifyTaskMeta(meta: TaskMeta, properties = DEFAULT_TASK_PROPERTIES): string {
  const values = Object.entries(toFrontmatter(meta, properties, {})).filter(([, value]) => value !== undefined)
  return `---\n${stringifyYaml(Object.fromEntries(values))}---\n`
}

export function parseTaskMeta(content: string, basename: string): TaskMeta {
  const parsed = parseFrontmatter(content)
  if (parsed === null) {
    return { name: basename }
  }

  return {
    name: basename,
    ...parseTaskMetaFromRecord(parsed),
  }
}

export function parseTaskMetaFromRecord(
  record: Record<string, unknown>,
  properties = DEFAULT_TASK_PROPERTIES
): TaskMeta {
  const end = asString(record[properties.end])
  return {
    name: asString(record['name']),
    start: asString(record[properties.start]),
    end: end !== undefined && properties.endIsLastDay ? shiftDay(end, 1) : end,
    progress: asNumber(record['progress']),
    type: parseTaskType(record['type']),
    category: parseTaskCategory(record['category']),
    tags: parseTags(record['tags']),
    depends: parseDependencies(record[properties.depends]),
  }
}

function toFrontmatter(
  patch: TaskMetaPatch,
  properties: TaskProperties,
  current: Record<string, unknown>
): Record<string, unknown> {
  const { start, end, depends, ...rest } = patch
  return {
    ...rest,
    ...('start' in patch && { [properties.start]: start }),
    ...('end' in patch && { [properties.end]: end !== undefined && properties.endIsLastDay ? shiftDay(end, -1) : end }),
    ...('depends' in patch && {
      [properties.depends]: updateDependencies(current[properties.depends], depends ?? [], properties.depends),
    }),
  }
}

function parseTaskType(value: unknown): TaskMeta['type'] {
  if (value === 'task' || value === 'milestone' || value === 'summary') {
    return value
  }
  return undefined
}

export function parseTaskCategory(value: unknown): TaskMeta['category'] {
  const category = asId(value)
  return category === UNASSIGNED_CATEGORY_ID ? undefined : category
}

/** Like Obsidian, accepts a list or a text with several tags, with or without `#`. */
function parseTags(value: unknown): string[] | undefined {
  const items: unknown[] = Array.isArray(value) ? value : (asId(value)?.split(/[\s,]+/) ?? [])
  const tags = items.map((item) => asId(item)?.replace(/^#/, '') ?? '').filter((tag) => tag !== '')
  return tags.length > 0 ? [...new Set(tags)] : undefined
}
