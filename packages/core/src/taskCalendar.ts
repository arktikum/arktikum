import type { ICalendarEvent, IEventInput } from '@arktikum/calendar-core'

import type { BoardTaskInput } from './types/board.ts'

import { addTime, MS_PER_DAY } from './date.ts'

export interface TaskDates {
  startDate: Date
  endDate: Date
}

/** Groups and tasks without dates are left out. */
export function toCalendarEvents(tasks: readonly BoardTaskInput[]): IEventInput[] {
  return tasks.flatMap((task) => toEventInput(task) ?? [])
}

/** Only milestones can't be resized. They have no length, so they end when they start. */
export function getTaskDates(event: ICalendarEvent): TaskDates {
  const startDate = fromCalendarDate(event.startDate)
  return { startDate, endDate: event.resizable ? fromCalendarDate(event.endDate) : startDate }
}

function toEventInput(task: BoardTaskInput): IEventInput | null {
  if (task.type === 'summary' || task.undated || task.startDate === undefined) {
    return null
  }

  const { id, name, columnId } = task
  const start = new Date(task.startDate)
  const event = { id, name, categoryId: columnId, startDate: toCalendarDate(start) }
  if (task.type === 'milestone') {
    return { ...event, allDay: isDay(start), resizable: false }
  }

  const end = task.endDate === undefined ? addTime(start, task.duration ?? 1, 'd') : new Date(task.endDate)
  return { ...event, endDate: toCalendarDate(end), allDay: isDay(start) && isDay(end) }
}

function isDay(date: Date): boolean {
  return date.getTime() % MS_PER_DAY === 0
}

/**
 * Dates of tasks have no time zone and are kept in UTC, but the calendar shows local dates.
 * The result has the same day and time on the clock.
 */
function toCalendarDate(date: Date): Date {
  return new Date(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
    date.getUTCHours(),
    date.getUTCMinutes(),
    date.getUTCSeconds()
  )
}

/** The reverse of `toCalendarDate`. */
function fromCalendarDate(date: Date): Date {
  return new Date(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds())
  )
}
