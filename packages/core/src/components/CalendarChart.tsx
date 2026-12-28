import type { CalendarController, CalendarView, IWritableHistory } from '@arktikum/calendar-core'
import type { IHistory, TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'
import type { MutableRefObject } from 'react'

import { bindToHistory, toDateString } from '@arktikum/calendar-core'
import { Calendar } from '@arktikum/calendar-react'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { useEffect, useRef } from 'react'

import type { GanttSettings } from '../settings.ts'
import type { BoardTaskInput } from '../types/board.ts'

import { getTaskDates } from '../taskCalendar.ts'
import { TaskEditor } from './TaskEditor.tsx'

const COMPONENTS = { EventEditor: TaskEditor }

export interface CalendarChartState {
  calendarView: CalendarView
  /** The shown day, or a day of the shown week or month, as YYYY-MM-DD. */
  calendarDate: string
  hiddenColumnIds: readonly CategoryId[]
}

export interface CalendarChartProps {
  calendar: CalendarController
  settings: GanttSettings
  gap?: number
  /** Records the changes. */
  history: IWritableHistory<CalendarController>
  /** Lets the parent undo and redo the changes made in the calendar. */
  historyRef: MutableRefObject<IHistory | null>
  onStateChange?: (changes: Partial<CalendarChartState>) => void
  sidebarCollapsed?: boolean
  sidebarWidth?: number
  onSidebarWidthChange?: (width: number) => void
  /** Also called when undo brings back a removed task. */
  onTaskAdded?: (task: BoardTaskInput) => void
  onTaskRemoved?: (taskId: TaskId) => void
  onTaskDatesChange?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onTaskNavigation?: (taskId: TaskId) => void
}

export function CalendarChart({
  calendar,
  settings,
  gap,
  history,
  historyRef,
  onStateChange,
  sidebarCollapsed = false,
  sidebarWidth,
  onSidebarWidthChange,
  onTaskAdded,
  onTaskRemoved,
  onTaskDatesChange,
  onTaskColumnChanged,
  onTaskNavigation,
}: CalendarChartProps) {
  const callbacks = {
    onStateChange,
    onTaskAdded,
    onTaskColumnChanged,
    onTaskDatesChange,
    onTaskRemoved,
  }
  // New callbacks must not renew the subscriptions below.
  const callbacksRef = useRef(callbacks)

  useEffect(() => {
    callbacksRef.current = callbacks
  })

  useEffect(() => {
    const boundHistory = bindToHistory(calendar, history)
    historyRef.current = boundHistory
    return () => {
      boundHistory.dispose()
      historyRef.current = null
    }
  }, [calendar, history, historyRef])

  useEffect(() => {
    const unsubscribes = [
      calendar.on('events:added', ({ events }) => {
        for (const event of events) {
          const { id, name, categoryId: columnId } = event
          const task = { id, name, type: 'task', parentId: null, progress: 0, columnId } as const
          callbacksRef.current.onTaskAdded?.({ ...task, ...getTaskDates(event) })
        }
      }),
      calendar.on('events:removed', ({ eventIds }) =>
        eventIds.forEach((eventId) => callbacksRef.current.onTaskRemoved?.(eventId))
      ),
      calendar.on('events:updated', ({ eventId, change: { previous, current } }) => {
        const { onTaskColumnChanged, onTaskDatesChange } = callbacksRef.current
        if (previous.categoryId !== current.categoryId) {
          onTaskColumnChanged?.(eventId, current.categoryId ?? UNASSIGNED_CATEGORY_ID)
        }
        const [from, to] = [getTaskDates(previous), getTaskDates(current)]
        if (from.startDate.getTime() !== to.startDate.getTime() || from.endDate.getTime() !== to.endDate.getTime()) {
          onTaskDatesChange?.(eventId, to.startDate, to.endDate)
        }
      }),
      calendar.on('view:changed', ({ view, date }) =>
        callbacksRef.current.onStateChange?.({ calendarView: view, calendarDate: toDateString(date) })
      ),
      calendar.on('categories:changed', () => {
        const columnIds = calendar.getCategories().map(({ id }) => id)
        callbacksRef.current.onStateChange?.({
          hiddenColumnIds: columnIds.filter((columnId) => calendar.isCategoryHidden(columnId)),
        })
      }),
    ]
    return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
  }, [calendar])

  return (
    <Calendar
      controller={calendar}
      components={COMPONENTS}
      sidebarCollapsible={false}
      onEventNavigation={onTaskNavigation}
    >
      <Calendar.Container gap={gap}>
        {!sidebarCollapsed && (
          <Calendar.Sidebar
            title={''}
            width={sidebarWidth ?? settings.listWidth}
            variant={'island'}
            onWidthChange={onSidebarWidthChange}
          />
        )}
        <Calendar.View />
      </Calendar.Container>
    </Calendar>
  )
}
