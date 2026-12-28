import type { CalendarController, IWritableHistory as ICalendarHistory } from '@arktikum/calendar-core'
import type { GanttController, IDependencyInput, IWritableHistory as IGanttHistory, TaskId } from '@arktikum/gantt-core'
import type { IWritableHistory as IKanbanHistory, KanbanController } from '@arktikum/kanban-core'

import { createHistory as createCalendarHistory } from '@arktikum/calendar-core'
import { createHistory as createGanttHistory } from '@arktikum/gantt-core'
import { createHistory as createKanbanHistory } from '@arktikum/kanban-core'

import type { BoardTaskInput } from './types/board.ts'

export interface RemovedTask {
  task: BoardTaskInput
  /** Position among all tasks. */
  index: number
  dependencies: readonly IDependencyInput[]
}

/** Undo histories of the views. They don't depend on a board, so a new one can continue them. */
export interface BoardHistory {
  readonly gantt: IGanttHistory<GanttController>
  readonly kanban: IKanbanHistory<KanbanController>
  readonly calendar: ICalendarHistory<CalendarController>
  /** The calendar knows only a part of a task, so the rest is kept here until undo brings the task back. */
  readonly removedTasks: Map<TaskId, RemovedTask>
}

export function createBoardHistory(): BoardHistory {
  return {
    gantt: createGanttHistory(),
    kanban: createKanbanHistory(),
    calendar: createCalendarHistory(),
    removedTasks: new Map(),
  }
}
