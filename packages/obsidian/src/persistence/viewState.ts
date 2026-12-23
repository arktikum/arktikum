import type { BoardViewState } from '@arktikum/arktikum-core/board'

import { asBoolean, asRecord } from './parse/primitives.ts'
import { parseTimeScaleUnit, parseZoom } from './project.ts'

export type SavedViewState = Partial<BoardViewState>

export function parseViewState(value: unknown): SavedViewState {
  const record = asRecord(value) ?? {}
  const { view, sidebarWidth } = record
  return {
    view: view === 'gantt' || view === 'kanban' ? view : undefined,
    sidebarCollapsed: asBoolean(record['sidebarCollapsed']),
    sidebarWidth: typeof sidebarWidth === 'number' && sidebarWidth > 0 ? sidebarWidth : undefined,
    criticalPathEnabled: asBoolean(record['criticalPathEnabled']),
    unit: parseTimeScaleUnit(record['unit']),
    zoom: parseZoom(record['zoom']),
  }
}
