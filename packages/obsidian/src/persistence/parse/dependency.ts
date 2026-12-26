import type { TaskDependency } from '@arktikum/arktikum-core'
import type { DependencyType } from '@arktikum/gantt-core'

import { deepEqual } from '../../utils/deepEqual.ts'
import { formatDuration, parseDuration } from './duration.ts'
import { asId, asString, isRecord } from './primitives.ts'

/** TaskNotes saves its dependencies in this property by default. */
const TASK_NOTES_PROPERTY = 'blockedBy'

const TASK_NOTES_TYPES: Record<DependencyType, string> = {
  FS: 'FINISHTOSTART',
  SS: 'STARTTOSTART',
  FF: 'FINISHTOFINISH',
  SF: 'STARTTOFINISH',
}

/**
 * Reads a list of dependencies. An item is a text such as `[[Design]] [SS]`, or an object of the TaskNotes plugin:
 * `{ uid: '[[Design]]', reltype: 'STARTTOSTART', gap: 'P1D' }`.
 */
export function parseDependencies(value: unknown): TaskDependency[] {
  return toItems(value).flatMap((item) => parseDependency(item) ?? [])
}

/** Returns the list to save. Items that didn't change, and items that can't be read, stay as they are in the note. */
export function updateDependencies(
  value: unknown,
  dependencies: readonly TaskDependency[],
  propertyName: string
): unknown[] {
  const savedItems = toItems(value).map((item) => ({ item, dependency: parseDependency(item) }))
  const usesObjects = propertyName === TASK_NOTES_PROPERTY || savedItems.some(({ item }) => isRecord(item))

  const items = dependencies.map((dependency) => {
    const unchanged = savedItems.find((saved) => deepEqual(saved.dependency, dependency))
    if (unchanged) {
      return unchanged.item
    }
    const changedItem = savedItems.find((saved) => saved.dependency?.name === dependency.name)?.item
    if (isRecord(changedItem)) {
      return { ...changedItem, reltype: TASK_NOTES_TYPES[dependency.type] }
    }
    return usesObjects ? toTaskNotesItem(dependency) : stringifyDependency(dependency)
  })
  const unreadableItems = savedItems.filter(({ dependency }) => dependency === null).map(({ item }) => item)
  return [...items, ...unreadableItems]
}

function toItems(value: unknown): unknown[] {
  const items: unknown[] = Array.isArray(value) ? value : [value]
  return items.map(restoreLink).filter((item) => item !== undefined && item !== null && item !== '')
}

/** YAML reads an unquoted `[[Note]]` as nested lists. */
function restoreLink(item: unknown): unknown {
  return Array.isArray(item) ? `[[${item.flat(Infinity).join(', ')}]]` : item
}

function parseDependency(item: unknown): TaskDependency | null {
  return isRecord(item) ? parseTaskNotesItem(item) : parseText(asId(item) ?? '')
}

function parseText(text: string): TaskDependency | null {
  const match = /^(.+?)\s*(?:\[\s*(FS|SS|FF|SF)\s*\])?$/i.exec(text)
  return match?.[1] === undefined
    ? null
    : { name: match[1], type: (match[2]?.toUpperCase() as DependencyType | undefined) ?? 'FS', lag: 0 }
}

function parseTaskNotesItem(item: Record<string, unknown>): TaskDependency | null {
  const uid = asString(item['uid'])
  if (uid === undefined) {
    return null
  }
  const savedType = asString(item['reltype'])?.toUpperCase()
  const type = (Object.keys(TASK_NOTES_TYPES) as DependencyType[]).find((key) => TASK_NOTES_TYPES[key] === savedType)
  return { name: toLink(uid), type: type ?? 'FS', lag: parseDuration(asString(item['gap']) ?? '') ?? 0 }
}

/** TaskNotes accepts `[[links]]`, `[Markdown](links.md)` and paths. */
function toLink(uid: string): string {
  if (uid.startsWith('[[')) {
    return uid
  }
  const markdownPath = /^\[[^\]]*\]\(<?(.+?)>?\)$/.exec(uid)?.[1]
  const path = markdownPath === undefined ? uid : decodePath(markdownPath)
  return `[[${path.replace(/\.md$/i, '')}]]`
}

function decodePath(path: string): string {
  try {
    return decodeURIComponent(path)
  } catch {
    return path
  }
}

function toTaskNotesItem({ name, type, lag }: TaskDependency): Record<string, string> {
  return { uid: name, reltype: TASK_NOTES_TYPES[type], ...(lag !== 0 && { gap: formatDuration(lag) }) }
}

function stringifyDependency({ name, type }: TaskDependency): string {
  return type === 'FS' ? name : `${name} [${type}]`
}
