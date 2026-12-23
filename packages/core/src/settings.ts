import type { TimeScaleUnit } from '@arktikum/gantt-core'

export const TIME_SCALE_UNITS: readonly TimeScaleUnit[] = ['hour', 'day', 'week', 'month', 'quarter', 'year']

export const TIME_SCALE_UNIT_LABELS: Record<TimeScaleUnit, string> = {
  hour: 'Hour',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
}

export interface GanttSettings {
  defaultUnit: TimeScaleUnit
  defaultZoom: number
  rowHeight: number
  listWidth: number
}

export const DEFAULT_SETTINGS: GanttSettings = {
  defaultUnit: 'day',
  defaultZoom: 40,
  rowHeight: 36,
  listWidth: 250,
}
