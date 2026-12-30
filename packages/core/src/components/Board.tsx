import type { CalendarView } from '@arktikum/calendar-core'
import type {
  DependencyType,
  IDependency,
  IDependencyInput,
  IHistory,
  TaskId,
  TimeScaleUnit,
} from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { createCalendar } from '@arktikum/calendar-core'
import { CalendarProvider, Navigation } from '@arktikum/calendar-react'
import {
  Button,
  CriticalPathIcon,
  CriticalPathOutlineIcon,
  GitHubIcon,
  GroupButton,
  IconButton,
  LinkIcon,
  Logo,
  Select,
  Separator,
  SidebarIcon,
  Switcher,
  SwitcherItem,
  ThemeIcon,
  TodayFocusIcon,
} from '@arktikum/components-react'
import { type ChangeEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import type { BoardHistory } from '../history.ts'
import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMove, TaskMoveHandler } from '../taskMoves.ts'
import type { TaskProgressHandler } from '../taskProgress.ts'
import type { BoardModel, BoardTaskInput } from '../types/board.ts'
import type { CalendarChartState } from './CalendarChart.tsx'
import type { GanttChartHandle } from './GanttChart.tsx'
import type { ColumnRemoveHandler } from './KanbanChart.tsx'

import { addTime } from '../date.ts'
import { createBoardHistory } from '../history.ts'
import { handleHistoryKeys } from '../historyKeys.ts'
import { DEFAULT_SETTINGS, TIME_SCALE_UNIT_LABELS, TIME_SCALE_UNITS } from '../settings.ts'
import { toCalendarEvents } from '../taskCalendar.ts'
import { applyTaskPositions } from '../taskMoves.ts'
import { CalendarChart } from './CalendarChart.tsx'
import { GanttChart } from './GanttChart.tsx'
import { KanbanChart } from './KanbanChart.tsx'
import { SnapToGridIcon } from './SnapToGridIcon.tsx'

import './board.css'

export type BoardView = 'gantt' | 'kanban' | 'calendar'
export type BoardTheme = 'light' | 'dark'

export interface BoardViewState extends Partial<CalendarChartState> {
  view: BoardView
  calendarView: CalendarView
  sidebarCollapsed: boolean
  sidebarWidth: number
  criticalPathEnabled: boolean
  /** Dragged tasks snap to days, or to hours when it's off. */
  snapToDays: boolean
  unit?: TimeScaleUnit
  zoom?: number
}

const MIN_ZOOM = 5
const MAX_ZOOM = 200
const GAP = 8
const IN_PROGRESS_COLUMN_ID: CategoryId = 'in-progress'
const DONE_COLUMN_ID: CategoryId = 'done'
const GITHUB_URL = 'https://github.com/arktikum/arktikum'
const CALENDAR_VIEW_LABELS: Record<CalendarView, string> = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
  agenda: 'Agenda',
}

export interface BoardProps {
  /** Only the initial one. To show another model, change the `key` of the board. */
  model: BoardModel
  settings?: GanttSettings
  theme?: BoardTheme
  initialState?: Partial<BoardViewState>
  /** Pass the same one to a new board to keep undo working. */
  history?: BoardHistory
  branded?: boolean
  /** Shows only the Gantt chart, without a way to switch to another view. */
  ganttOnly?: boolean
  /** Shows the toolbar in this element instead of above the chart. */
  toolbarContainer?: HTMLElement | null
  /** Shown in the toolbar before the switcher of views. */
  toolbarActions?: ReactNode
  onThemeChange?: (theme: BoardTheme) => void
  onStateChange?: (changes: Partial<BoardViewState>) => void
  /** Called with the whole model after every change made by the user. */
  onModelChange?: (model: BoardModel) => void
  onReady?: (handle: GanttChartHandle | null) => void
  onTaskDatesChange?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onTaskProgressChange?: TaskProgressHandler
  onTaskMoved?: TaskMoveHandler
  /** The lag is in days. */
  onConnectionCreated?: (predecessorId: TaskId, successorId: TaskId, type: DependencyType, lag: number) => void
  onDependenciesRemoved?: (dependencies: readonly IDependency[]) => void
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onKanbanOrderChanged?: (order: readonly TaskId[]) => void
  onTaskNavigation?: (taskId: TaskId) => void
  onColumnRemove?: ColumnRemoveHandler
  /** Returns the id for a task that is about to be added. */
  getNewTaskId?: (name: string) => TaskId
  /** Also called when undo brings back a removed task. */
  onTaskAdded?: (task: BoardTaskInput) => void
  /** Return false to keep the task. */
  confirmTaskRemoval?: (name: string) => Promise<boolean>
  onTaskRemoved?: (taskId: TaskId) => void
}

export function Board({
  model,
  settings = DEFAULT_SETTINGS,
  theme = 'light',
  initialState,
  history: initialHistory,
  branded,
  ganttOnly,
  toolbarContainer,
  toolbarActions,
  onThemeChange,
  onStateChange,
  onModelChange,
  onReady,
  onTaskDatesChange,
  onTaskProgressChange,
  onTaskMoved,
  onConnectionCreated,
  onDependenciesRemoved,
  onTaskColumnChanged,
  onKanbanOrderChanged,
  onTaskNavigation,
  onColumnRemove,
  getNewTaskId = createTaskId,
  onTaskAdded,
  confirmTaskRemoval = acceptRemoval,
  onTaskRemoved,
}: BoardProps) {
  const [state, setState] = useState<BoardViewState>(() => ({
    view: initialState?.view ?? 'gantt',
    sidebarCollapsed: initialState?.sidebarCollapsed ?? true,
    sidebarWidth: initialState?.sidebarWidth ?? settings.listWidth,
    criticalPathEnabled: initialState?.criticalPathEnabled ?? false,
    snapToDays: initialState?.snapToDays ?? true,
    unit: initialState?.unit,
    zoom: initialState?.zoom,
    calendarView: initialState?.calendarView ?? 'month',
    calendarDate: initialState?.calendarDate,
    hiddenColumnIds: initialState?.hiddenColumnIds,
  }))
  const { view, sidebarCollapsed, sidebarWidth, criticalPathEnabled, snapToDays, unit, zoom, calendarView } = state
  const selectedUnit = unit ?? settings.defaultUnit
  const isHourScale = selectedUnit === 'hour'
  const chartHandleRef = useRef<GanttChartHandle | null>(null)
  const [history] = useState(() => initialHistory ?? createBoardHistory())
  const historyRef = useRef<IHistory | null>(null)
  const boardRef = useRef<HTMLDivElement>(null)

  // Makes the undo keys work at once, without a click on the board.
  useEffect(() => {
    const board = boardRef.current
    if (board && board.ownerDocument.activeElement === board.ownerDocument.body) {
      board.focus({ preventScroll: true })
    }
  }, [])

  const updateState = useCallback(
    (changes: Partial<BoardViewState>) => {
      setState((current) => ({ ...current, ...changes }))
      onStateChange?.(changes)
    },
    [onStateChange]
  )

  // The model with the user's changes applied. It isn't a state, because the chart is rebuilt for every new model.
  const modelRef = useRef(model)

  // eslint-disable-next-line react-hooks/exhaustive-deps -- the next view has to include the changes kept in the ref
  const currentModel = useMemo(() => modelRef.current, [view])

  const updateModel = useCallback(
    (changes: Partial<BoardModel>) => {
      modelRef.current = { ...modelRef.current, ...changes }
      onModelChange?.(modelRef.current)
    },
    [onModelChange]
  )

  const updateTask = useCallback(
    (taskId: TaskId, changes: Partial<BoardTaskInput>) =>
      updateModel({
        tasks: modelRef.current.tasks.map((task) => (task.id === taskId ? { ...task, ...changes } : task)),
      }),
    [updateModel]
  )

  const ganttModel = useMemo(() => toGanttModel(currentModel), [currentModel])

  const taskCallbacks = { confirmTaskRemoval, getNewTaskId }
  // New callbacks must not create a new calendar, or it would lose the selection and the open editor.
  const taskCallbacksRef = useRef(taskCallbacks)

  useEffect(() => {
    taskCallbacksRef.current = taskCallbacks
  })

  const calendar = useMemo(
    () =>
      view === 'calendar'
        ? createCalendar({
            events: toCalendarEvents(currentModel.tasks),
            categories: currentModel.columns.map((column) => ({
              ...column,
              style: column.id === DONE_COLUMN_ID ? 'muted' : 'colored',
            })),
            hiddenCategoryIds: state.hiddenColumnIds,
            view: state.calendarView,
            date: state.calendarDate,
            defaultAllDay: true,
            createEventId: ({ name }) => taskCallbacksRef.current.getNewTaskId(name),
            confirmRemoval: ({ name }) => taskCallbacksRef.current.confirmTaskRemoval(name),
          })
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- later the calendar changes its state on its own
    [currentModel, view]
  )

  const handleTaskDatesChange = useCallback(
    (taskId: TaskId, startDate: Date, endDate: Date) => {
      updateTask(taskId, { startDate, endDate, undated: undefined })
      updateModel(extendRange(modelRef.current, startDate, endDate))
      onTaskDatesChange?.(taskId, startDate, endDate)
    },
    [onTaskDatesChange, updateModel, updateTask]
  )

  const handleConnectionCreated = useCallback(
    (predecessorId: TaskId, successorId: TaskId, type: DependencyType, lag: number) => {
      const { dependencies = [] } = modelRef.current
      updateModel({ dependencies: [...dependencies, { predecessorId, successorId, type, lag }] })
      onConnectionCreated?.(predecessorId, successorId, type, lag)
    },
    [onConnectionCreated, updateModel]
  )

  const handleDependenciesRemoved = useCallback(
    (removed: readonly IDependency[]) => {
      updateModel({
        dependencies: modelRef.current.dependencies?.filter(
          ({ predecessorId, successorId }) =>
            !removed.some((item) => item.predecessorId === predecessorId && item.successorId === successorId)
        ),
      })
      onDependenciesRemoved?.(removed)
    },
    [onDependenciesRemoved, updateModel]
  )

  const handleTaskMoved = useCallback(
    (move: TaskMove): boolean => {
      const isAccepted = onTaskMoved?.(move) ?? true
      if (isAccepted) {
        updateModel({ tasks: applyTaskPositions(modelRef.current.tasks, move.positions) })
      }
      return isAccepted
    },
    [onTaskMoved, updateModel]
  )

  const handleTaskProgressChange = useCallback<TaskProgressHandler>(
    (taskId, progress) => {
      updateTask(taskId, { progress })
      onTaskProgressChange?.(taskId, progress)
    },
    [onTaskProgressChange, updateTask]
  )

  const handleTaskColumnChanged = useCallback(
    (taskId: TaskId, columnId: CategoryId) => {
      updateTask(taskId, { columnId })
      onTaskColumnChanged?.(taskId, columnId)
    },
    [onTaskColumnChanged, updateTask]
  )

  const handleTaskFinishedChange = useCallback((taskId: TaskId, finished: boolean) => {
    const columnId = finished ? DONE_COLUMN_ID : IN_PROGRESS_COLUMN_ID
    // The columns come from the project, so it may not have this one.
    if (!modelRef.current.columns.some((column) => column.id === columnId)) {
      return
    }
    chartHandleRef.current?.setTaskCategory(taskId, columnId)
  }, [])

  const handleKanbanOrderChanged = useCallback(
    (order: readonly TaskId[]) => {
      updateModel({ kanbanOrder: order })
      onKanbanOrderChanged?.(order)
    },
    [onKanbanOrderChanged, updateModel]
  )

  const handleColumnRemove = useCallback<ColumnRemoveHandler>(
    async (column, taskCount) => {
      const isAccepted = (await onColumnRemove?.(column, taskCount)) ?? false
      if (isAccepted) {
        updateModel({ columns: modelRef.current.columns.filter(({ id }) => id !== column.id) })
      }
      return isAccepted
    },
    [onColumnRemove, updateModel]
  )

  const handleTaskAdded = useCallback(
    (addedTask: BoardTaskInput) => {
      const { tasks, dependencies = [] } = modelRef.current
      const removed = addedTask.id === undefined ? undefined : history.removedTasks.get(addedTask.id)
      const task = removed?.task ?? addedTask
      updateModel({
        tasks: tasks.toSpliced(removed?.index ?? tasks.length, 0, task),
        dependencies: [...dependencies, ...(removed?.dependencies ?? [])],
        ...extendRange(modelRef.current, addedTask.startDate, addedTask.endDate),
      })
      onTaskAdded?.(task)
    },
    [history, onTaskAdded, updateModel]
  )

  const handleTaskRemoved = useCallback(
    (taskId: TaskId) => {
      const { tasks, dependencies = [] } = modelRef.current
      const index = tasks.findIndex((task) => task.id === taskId)
      const task = tasks[index]
      if (!task) {
        return
      }

      const isLinked = ({ predecessorId, successorId }: IDependencyInput): boolean =>
        predecessorId === taskId || successorId === taskId
      history.removedTasks.set(taskId, { task, index, dependencies: dependencies.filter(isLinked) })
      updateModel({
        tasks: tasks.toSpliced(index, 1),
        dependencies: dependencies.filter((dependency) => !isLinked(dependency)),
      })
      onTaskRemoved?.(taskId)
    },
    [history, onTaskRemoved, updateModel]
  )

  const handleViewChange = useCallback((value: string) => updateState({ view: value as BoardView }), [updateState])

  const handleChartReady = useCallback(
    (handle: GanttChartHandle | null) => {
      chartHandleRef.current = handle
      onReady?.(handle)
    },
    [onReady]
  )

  const toggleSidebar = useCallback(
    () => updateState({ sidebarCollapsed: !sidebarCollapsed }),
    [sidebarCollapsed, updateState]
  )

  const toggleCriticalPath = useCallback(
    () => updateState({ criticalPathEnabled: !criticalPathEnabled }),
    [criticalPathEnabled, updateState]
  )

  const toggleSnapping = useCallback(() => updateState({ snapToDays: !snapToDays }), [snapToDays, updateState])

  const handleSidebarWidthChange = useCallback((width: number) => updateState({ sidebarWidth: width }), [updateState])

  const toggleTheme = useCallback(() => {
    onThemeChange?.(theme === 'light' ? 'dark' : 'light')
  }, [onThemeChange, theme])

  const handleUnitChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => updateState({ unit: event.target.value as TimeScaleUnit }),
    [updateState]
  )

  const handleCalendarViewChange = useCallback(
    (event: ChangeEvent<HTMLSelectElement>) => calendar?.setView(event.target.value as CalendarView),
    [calendar]
  )

  const zoomBy = useCallback((factor: number) => {
    const handle = chartHandleRef.current
    if (!handle) {
      return
    }

    const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(handle.getZoom() * factor)))
    handle.setZoom(next)
  }, [])

  const zoomIn = useCallback(() => zoomBy(1.25), [zoomBy])
  const zoomOut = useCallback(() => zoomBy(0.8), [zoomBy])

  const toolbar = (
    <div className="arktikum-board-toolbar">
      {branded && <Logo size={'small'} />}
      <IconButton
        onClick={toggleSidebar}
        title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      >
        <SidebarIcon open={!sidebarCollapsed} />
      </IconButton>
      {view === 'gantt' && (
        <>
          <Separator
            spaceLeft={0}
            spaceRight={0}
          />
          <IconButton
            checked={criticalPathEnabled}
            onClick={toggleCriticalPath}
            title={criticalPathEnabled ? 'Hide critical path' : 'Show critical path'}
          >
            {criticalPathEnabled ? <CriticalPathIcon /> : <CriticalPathOutlineIcon />}
          </IconButton>
          <IconButton
            checked={snapToDays && !isHourScale}
            disabled={isHourScale}
            onClick={toggleSnapping}
            title={getSnappingTitle(snapToDays, isHourScale)}
          >
            <SnapToGridIcon />
          </IconButton>
          <Select
            width="fitContent"
            divider
            selectedLabel={TIME_SCALE_UNIT_LABELS[selectedUnit].charAt(0)}
            value={selectedUnit}
            onChange={handleUnitChange}
            title="Time scale"
            aria-label="Time scale"
          >
            {TIME_SCALE_UNITS.map((item) => (
              <option
                key={item}
                value={item}
              >
                {TIME_SCALE_UNIT_LABELS[item]}
              </option>
            ))}
          </Select>
          <GroupButton aria-label="Zoom">
            <Button
              variant="icon"
              onClick={zoomOut}
              title="Zoom out"
            >
              −
            </Button>
            <Button
              variant="icon"
              onClick={zoomIn}
              title="Zoom in"
            >
              +
            </Button>
          </GroupButton>
        </>
      )}
      {calendar && (
        <CalendarProvider controller={calendar}>
          <Separator
            spaceLeft={0}
            spaceRight={0}
          />
          <div className="arktikum-board-toolbar-calendar">
            <IconButton
              title={'Go to Today'}
              onClick={() => calendar.goToToday()}
            >
              <TodayFocusIcon />
            </IconButton>
            <Select
              width="fitContent"
              value={calendarView}
              divider={true}
              selectedLabel={CALENDAR_VIEW_LABELS[calendarView].charAt(0)}
              onChange={handleCalendarViewChange}
              title="Calendar view"
              aria-label="Calendar view"
            >
              {Object.entries(CALENDAR_VIEW_LABELS).map(([item, label]) => (
                <option
                  key={item}
                  value={item}
                >
                  {label}
                </option>
              ))}
            </Select>
            <Separator
              spaceLeft={2}
              spaceRight={0}
            />
            <Navigation />
          </div>
        </CalendarProvider>
      )}
      <div className="arktikum-board-toolbar-end">
        {toolbarActions}
        {!ganttOnly && (
          <Switcher
            size={'small'}
            value={view}
            onValueChange={handleViewChange}
          >
            <SwitcherItem value="gantt">Gantt</SwitcherItem>
            <SwitcherItem value="kanban">Kanban</SwitcherItem>
            <SwitcherItem value="calendar">Calendar</SwitcherItem>
          </Switcher>
        )}
        {branded && onThemeChange && (
          <IconButton
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
          >
            <ThemeIcon variant={theme === 'light' ? 'moon' : 'sun'} />
          </IconButton>
        )}
        {branded && (
          <LinkIcon
            href={GITHUB_URL}
            title="GitHub"
            aria-label="GitHub"
          >
            <GitHubIcon
              width={22}
              height={22}
            />
          </LinkIcon>
        )}
      </div>
    </div>
  )

  return (
    <div
      ref={boardRef}
      className="arktikum-board"
      tabIndex={-1}
      onKeyDown={(event) => handleHistoryKeys(event, historyRef.current)}
      // A dropped card is rendered again in its new place and loses the focus.
      onDrop={(event) => event.currentTarget.focus()}
    >
      {toolbarContainer ? createPortal(toolbar, toolbarContainer) : toolbar}
      <div className="arktikum-board-content">
        {view === 'kanban' && (
          <KanbanChart
            model={currentModel}
            settings={settings}
            gap={GAP}
            history={history.kanban}
            historyRef={historyRef}
            sidebarCollapsed={sidebarCollapsed}
            sidebarWidth={sidebarWidth}
            onSidebarWidthChange={handleSidebarWidthChange}
            onTaskColumnChanged={handleTaskColumnChanged}
            onKanbanOrderChanged={handleKanbanOrderChanged}
            onTaskNavigation={onTaskNavigation}
            onColumnRemove={onColumnRemove && handleColumnRemove}
          />
        )}
        {calendar && (
          <CalendarChart
            calendar={calendar}
            settings={settings}
            gap={GAP}
            history={history.calendar}
            historyRef={historyRef}
            onStateChange={updateState}
            sidebarCollapsed={sidebarCollapsed}
            sidebarWidth={sidebarWidth}
            onSidebarWidthChange={handleSidebarWidthChange}
            onTaskAdded={handleTaskAdded}
            onTaskRemoved={handleTaskRemoved}
            onTaskDatesChange={handleTaskDatesChange}
            onTaskColumnChanged={handleTaskColumnChanged}
            onTaskNavigation={onTaskNavigation}
          />
        )}
        {view === 'gantt' && (
          <GanttChart
            model={ganttModel}
            settings={settings}
            gap={GAP}
            history={history.gantt}
            historyRef={historyRef}
            unit={unit}
            zoom={zoom}
            snapToDays={snapToDays}
            onScaleChange={updateState}
            onReady={handleChartReady}
            onTaskDatesChange={handleTaskDatesChange}
            onTaskMoved={handleTaskMoved}
            onConnectionCreated={handleConnectionCreated}
            onDependenciesRemoved={handleDependenciesRemoved}
            onTaskColumnChanged={handleTaskColumnChanged}
            onTaskFinishedChange={handleTaskFinishedChange}
            onTaskProgressChange={handleTaskProgressChange}
            onTaskNavigation={onTaskNavigation}
            criticalPathEnabled={criticalPathEnabled}
            taskListCollapsed={sidebarCollapsed}
            taskListWidth={sidebarWidth}
            onTaskListWidthChange={handleSidebarWidthChange}
          />
        )}
      </div>
    </div>
  )
}

function getSnappingTitle(snapToDays: boolean, isHourScale: boolean): string {
  if (isHourScale) {
    return 'Snap to days is not available in the hour scale'
  }
  return snapToDays ? 'Disable snap to days' : 'Enable snap to days'
}

function createTaskId(): TaskId {
  return crypto.randomUUID()
}

function acceptRemoval(): Promise<boolean> {
  return Promise.resolve(true)
}

/** The Gantt chart can't scroll to a task outside of the range, so the range grows together with the tasks. */
function extendRange(
  { start, end }: BoardModel,
  startDate: BoardTaskInput['startDate'],
  endDate: BoardTaskInput['endDate']
): Pick<BoardModel, 'end' | 'start'> {
  const minStart = startDate !== undefined ? addTime(new Date(startDate), -1, 'm') : undefined
  const minEnd = endDate !== undefined ? addTime(new Date(endDate), 1, 'm') : undefined
  return {
    start: start && minStart && minStart < start ? minStart : start,
    end: end && minEnd && minEnd > end ? minEnd : end,
  }
}

function toGanttModel(model: BoardModel): ProjectModel {
  return {
    id: model.name,
    name: model.name,
    start: model.start,
    end: model.end,
    tasks: model.tasks.map(({ columnId, ...task }) => ({
      ...task,
      categoryId: columnId,
      finished: columnId === undefined ? task.finished : columnId === DONE_COLUMN_ID,
    })),
    categories: model.columns,
    dependencies: model.dependencies ?? [],
  }
}
