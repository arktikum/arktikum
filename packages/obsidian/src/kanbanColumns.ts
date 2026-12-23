import type { KanbanColumn } from '@arktikum/arktikum-core'
import type { ITaskCategory } from '@arktikum/kanban-core'

import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'

/** Columns of a new project, also used for project files that don't list their columns. */
export const DEFAULT_COLUMNS: readonly KanbanColumn[] = [
  { id: 'todo', name: 'To Do', color: '#8b8b8b' },
  { id: 'in-progress', name: 'In Progress', color: '#8b5cf6' },
  { id: 'done', name: 'Done', color: '#10b981' },
]

export const COLUMN_COLORS: readonly string[] = [
  '#3b82f6',
  '#f59e0b',
  '#ec4899',
  '#14b8a6',
  '#ef4444',
  '#84cc16',
  '#6366f1',
  '#f97316',
  '#06b6d4',
  '#d946ef',
]

const UNASSIGNED_COLUMN: ITaskCategory = { id: UNASSIGNED_CATEGORY_ID, title: 'Unassigned', color: '#64748b' }

/** Fills in a missing name and color. The color is one the other columns don't use, while there are any left. */
export function createColumn(
  id: string,
  otherColumns: readonly KanbanColumn[],
  { name = toColumnName(id), color = pickColor(otherColumns) }: Partial<KanbanColumn> = {}
): KanbanColumn {
  return { id, name, color }
}

/** Appends a column for every id that has none. Returns the same array when there is nothing to add. */
export function addMissingColumns(columns: readonly KanbanColumn[], ids: Iterable<string>): readonly KanbanColumn[] {
  let result = columns
  for (const id of ids) {
    if (id !== UNASSIGNED_CATEGORY_ID && !result.some((column) => column.id === id)) {
      result = [...result, createColumn(id, result)]
    }
  }
  return result
}

/** The "Unassigned" column always exists, so it is added here instead of being stored in the project file. */
export function toBoardColumns(columns: readonly KanbanColumn[]): ITaskCategory[] {
  return [...columns.map(({ id, name, color }) => ({ id, title: name, color })), UNASSIGNED_COLUMN]
}

function pickColor(columns: readonly KanbanColumn[]): string {
  const used = new Set(columns.map((column) => column.color.toLowerCase()))
  const color = COLUMN_COLORS.find((candidate) => !used.has(candidate))
  return color ?? COLUMN_COLORS[columns.length % COLUMN_COLORS.length]!
}

function toColumnName(id: string): string {
  const words = id.split(/[-_\s]+/).filter((word) => word !== '')
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') || id
}
