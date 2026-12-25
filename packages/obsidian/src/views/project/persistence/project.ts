import { GanttFileMeta, KanbanColumn } from '@arktikum/arktikum-core'
import { TimeScaleUnit } from '@arktikum/gantt-core'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { App, parseYaml, stringifyYaml, TFile } from 'obsidian'

import { createColumn } from '../../../domain/kanbanColumns.ts'
import { extractFrontmatter, updateFrontmatterFromState } from '../../../persistence/parse/frontmatter.ts'
import { asId, asRecord, asString, asStringArray } from '../../../persistence/parse/primitives.ts'

export async function updateGanttFileMeta(
  app: App,
  file: TFile,
  update: (current: GanttFileMeta) => GanttFileMeta
): Promise<void> {
  await updateFrontmatterFromState(app, file, (current) => {
    const newValue = update(parseGanttFileMetaFromRecord(current))
    return {
      ...newValue,
    }
  })
}

export function stringifyGanttFileMeta(meta: GanttFileMeta): string {
  return `---\n${stringifyYaml(meta).trim()}\n---\n`
}

export function parseGanttFileMeta(content: string): GanttFileMeta {
  const yaml = extractFrontmatter(content)
  if (yaml === null) {
    return {}
  }

  const parsed = asRecord(parseYaml(yaml))
  if (!parsed) {
    return {}
  }

  return parseGanttFileMetaFromRecord(parsed)
}

export function parseGanttFileMetaFromRecord(value: Record<string, unknown>): GanttFileMeta {
  return {
    folder: asString(value['folder']),
    zoom: parseZoom(value['zoom']),
    unit: parseTimeScaleUnit(value['unit']),
    order: asStringArray(value['order']),
    kanbanOrder: asStringArray(value['kanbanOrder']),
    columns: parseColumns(value['columns']),
  }
}

function parseColumns(value: unknown): KanbanColumn[] | undefined {
  if (!Array.isArray(value)) {
    return undefined
  }

  const columns: KanbanColumn[] = []
  for (const item of value) {
    const record = asRecord(item)
    const id = asId(record?.['id'])
    if (id === undefined || id === UNASSIGNED_CATEGORY_ID || columns.some((column) => column.id === id)) {
      continue
    }
    columns.push(createColumn(id, columns, { name: asId(record?.['name']), color: asString(record?.['color']) }))
  }
  return columns
}

export function parseTimeScaleUnit(value: unknown): TimeScaleUnit | undefined {
  if (typeof value === 'string') {
    const lower = value.toLowerCase() as TimeScaleUnit
    if ((['hour', 'day', 'week', 'month', 'quarter', 'year'] as readonly string[]).includes(lower)) {
      return lower
    }
  }
  return undefined
}

export function parseZoom(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
  }
  return undefined
}
