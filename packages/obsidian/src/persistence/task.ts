import { TaskDependency, TaskMeta } from '@arktikum/arktikum-core'
import { DependencyType } from '@arktikum/gantt-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { App, TFile } from 'obsidian'

import { parseFrontmatter, updateFrontmatterFromState } from './parse/frontmatter.ts'
import { asId, asNumber, asString, asStringArray } from './parse/primitives.ts'

export type TaskMetaPatch = Partial<TaskMeta>

export async function updateTaskMeta(
  app: App,
  file: TFile,
  update: (current: TaskMeta) => TaskMetaPatch | null
): Promise<void> {
  await updateFrontmatterFromState(app, file, (current) => {
    const patch = update(parseTaskMetaFromRecord(current))
    if (patch === null) {
      return null
    }
    if (!('depends' in patch)) {
      return { ...patch }
    }
    return { ...patch, depends: patch.depends?.map(stringifyDependency) }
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

function parseTaskMetaFromRecord(record: Record<string, unknown>): TaskMeta {
  return {
    name: asString(record['name']),
    start: asString(record['start']),
    end: asString(record['end']),
    progress: asNumber(record['progress']),
    type: parseTaskType(record['type']),
    category: parseTaskCategory(record['category']),
    depends: parseDependencyRefs(record['depends'] ?? record['dependencies']),
    dependencies: undefined,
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

function stringifyDependency(dependency: TaskDependency): string {
  return dependency.type === 'FS' ? dependency.name : `${dependency.name} [${dependency.type}]`
}
