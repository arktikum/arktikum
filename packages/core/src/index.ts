/**
 * @arktikum/arktikum-core - Obsidian-free React Gantt components
 *
 * React components extracted from the Arktikum Obsidian plugin. The Obsidian
 * package wires these to the vault; consumers outside Obsidian pass a project
 * model directly.
 */

export { BoardApp, CalendarChart, GanttChart, KanbanChart } from './components/index.ts'
export type {
  BoardAppProps,
  CalendarChartProps,
  CalendarChartState,
  GanttChartHandle,
  GanttChartProps,
  KanbanChartProps,
} from './components/index.ts'

export { DEFAULT_SETTINGS, TIME_SCALE_UNIT_LABELS, TIME_SCALE_UNITS } from './settings.ts'
export type { GanttSettings } from './settings.ts'

export { toCalendarEvents } from './taskCalendar.ts'

export type { TaskMove, TaskMoveHandler, TaskPosition } from './taskMoves.ts'

export type { GanttFileMeta, KanbanColumn, ProjectModel, TaskDependency, TaskMeta } from './model.ts'

export { addTime, parseDate } from './date.ts'
