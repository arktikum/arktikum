import { GanttFileMeta } from '@arktikum/arktikum-core'
import { TimeScaleUnit } from '@arktikum/gantt-core'
import { App, parseYaml, TFile } from 'obsidian'

import { extractFrontmatter, updateFrontmatterFromState } from './parse/frontmatter.ts'
import { asRecord, asString, asStringArray } from './parse/primitives.ts'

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
  }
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