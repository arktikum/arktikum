import type { ITag } from '@arktikum/kanban-core'

import type { ProjectItem } from '../models/projectItem.ts'

export const TAG_COLORS: readonly string[] = [
  '#f97316',
  '#ef4444',
  '#eab308',
  '#84cc16',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
  '#6366f1',
  '#a855f7',
  '#d946ef',
  '#ec4899',
]

export function getTags(items: readonly ProjectItem[]): ITag[] {
  const ids = new Set(items.flatMap((item) => (item.type === 'note' ? (item.meta.tags ?? []) : [])))
  return [...ids].map((id) => ({ id, color: getTagColor(id) }))
}

/** The color depends only on the name, so a tag has the same color in every project. */
export function getTagColor(id: string): string {
  // Tags are case-insensitive in Obsidian.
  return TAG_COLORS[hash(id.toLowerCase()) % TAG_COLORS.length]!
}

/** FNV-1a */
function hash(text: string): number {
  let result = 2166136261
  for (const char of text) {
    result = Math.imul(result ^ char.codePointAt(0)!, 16777619) >>> 0
  }
  return result
}
