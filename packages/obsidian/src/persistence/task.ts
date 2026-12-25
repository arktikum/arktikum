import { TaskDependency, TaskMeta } from '@arktikum/arktikum-core'
import { DependencyType } from '@arktikum/gantt-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { App, TFile } from 'obsidian'

import { DEFAULT_TASK_PROPERTIES, type TaskMetaPatch, type TaskProperties } from '../models/task.ts'
import { parseFrontmatter, updateFrontmatterFromState } from './parse/frontmatter.ts'
import { asId, asNumber, asString, asStringArray } from './parse/primitives.ts'

export async function updateTaskMeta(
  app: App,
  file: TFile,
  update: (current: TaskMeta) => TaskMetaPatch | null,
  properties = DEFAULT_TASK_PROPERTIES
): Promise<void> {
  await updateFrontmatterFromState(app, file, (current) => {
    const patch = update(parseTaskMetaFromRecord(current, properties))
    return patch === null ? null : toFrontmatter(patch, properties)
  })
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
  return {
    name: asString(record['name']),
    start: asString(record[properties.start]),
    end: asString(record[properties.end]),
    progress: asNumber(record['progress']),
    type: parseTaskType(record['type']),
    category: parseTaskCategory(record['category']),
    tags: parseTags(record['tags']),
    depends: parseDependencyRefs(record[properties.depends]),
  }
}

function toFrontmatter(patch: TaskMetaPatch, properties: TaskProperties): Record<string, unknown> {
  const { start, end, depends, ...rest } = patch
  return {
    ...rest,
    ...('start' in patch && { [properties.start]: start }),
    ...('end' in patch && { [properties.end]: end }),
    ...('depends' in patch && { [properties.depends]: depends?.map(stringifyDependency) }),
  }
}

function parseDependencyRefs(value: unknown): TaskDependency[] {
  const references = Array.isArray(value) ? value.map(restoreLink) : value
  return asStringArray(references)
    .map(parseDependencyRef)
    .filter((dependency) => dependency.name !== '')
}

/** YAML reads an unquoted `[[Note]]` as nested lists. */
function restoreLink(item: unknown): unknown {
  return Array.isArray(item) ? `[[${item.flat(Infinity).join(', ')}]]` : item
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

function stringifyDependency(dependency: TaskDependency): string {
  return dependency.type === 'FS' ? dependency.name : `${dependency.name} [${dependency.type}]`
}
