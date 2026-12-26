import type { SavedViewState } from '../models/viewState.ts'

import { asBoolean, asRecord } from '../../../persistence/parse/primitives.ts'
import { parseTimeScaleUnit, parseZoom } from './project.ts'

export function parseViewState(value: unknown): SavedViewState {
  const record = asRecord(value) ?? {}
  const { view, sidebarWidth } = record
  return {
    view: view === 'gantt' || view === 'kanban' ? view : undefined,
    sidebarCollapsed: asBoolean(record['sidebarCollapsed']),
    sidebarWidth: typeof sidebarWidth === 'number' && sidebarWidth > 0 ? sidebarWidth : undefined,
    criticalPathEnabled: asBoolean(record['criticalPathEnabled']),
    snapToDays: asBoolean(record['snapToDays']),
    unit: parseTimeScaleUnit(record['unit']),
    zoom: parseZoom(record['zoom']),
  }
}
