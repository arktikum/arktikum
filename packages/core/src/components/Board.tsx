import type { DependencyType, IDependency, IHistory, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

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
} from '@arktikum/components-react'
import { type ChangeEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { BoardHistory } from '../history.ts'
import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMove, TaskMoveHandler } from '../taskMoves.ts'
import type { TaskProgressHandler } from '../taskProgress.ts'
import type { BoardModel, BoardTaskInput } from '../types/board.ts'
import type { GanttChartHandle } from './GanttChart.tsx'
import type { ColumnRemoveHandler } from './KanbanChart.tsx'

import { createBoardHistory } from '../history.ts'
import { handleHistoryKeys } from '../historyKeys.ts'
import { DEFAULT_SETTINGS, TIME_SCALE_UNIT_LABELS, TIME_SCALE_UNITS } from '../settings.ts'
import { applyTaskPositions } from '../taskMoves.ts'
import { GanttChart } from './GanttChart.tsx'
import { KanbanChart } from './KanbanChart.tsx'
import { SnapToGridIcon } from './SnapToGridIcon.tsx'

import './board.css'

export type BoardView = 'gantt' | 'kanban'
export type BoardTheme = 'light' | 'dark'

export interface BoardViewState {
  view: BoardView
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

export interface BoardProps {
  /** Only the initial one. To show another model, change the `key` of the board. */
  model: BoardModel
  settings?: GanttSettings
  theme?: BoardTheme
  initialState?: Partial<BoardViewState>
  /** Pass the same one to a new board to keep undo working. */
  history?: BoardHistory
  branded?: boolean
  /** Shows only the Gantt chart, without a way to switch to Kanban. */
  ganttOnly?: boolean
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
}

export function Board({
  model,
  settings = DEFAULT_SETTINGS,
  theme = 'light',
  initialState,
  history: initialHistory,
  branded,
  ganttOnly,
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
}: BoardProps) {
  const [state, setState] = useState<BoardViewState>(() => ({
    view: initialState?.view ?? 'gantt',
    sidebarCollapsed: initialState?.sidebarCollapsed ?? true,
    sidebarWidth: initialState?.sidebarWidth ?? settings.listWidth,
    criticalPathEnabled: initialState?.criticalPathEnabled ?? false,
    snapToDays: initialState?.snapToDays ?? true,
    unit: initialState?.unit,
    zoom: initialState?.zoom,
  }))
  const { view, sidebarCollapsed, sidebarWidth, criticalPathEnabled, snapToDays, unit, zoom } = state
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

  const handleTaskDatesChange = useCallback(
    (taskId: TaskId, startDate: Date, endDate: Date) => {
      updateTask(taskId, { startDate, endDate })
      onTaskDatesChange?.(taskId, startDate, endDate)
    },
    [onTaskDatesChange, updateTask]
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

  const handleViewChange = useCallback(
    (value: string) => updateState({ view: value === 'kanban' ? 'kanban' : 'gantt' }),
    [updateState]
  )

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

  return (
    <div
      ref={boardRef}
      className="arktikum-board"
      tabIndex={-1}
      onKeyDown={(event) => handleHistoryKeys(event, historyRef.current)}
      // A dropped card is rendered again in its new place and loses the focus.
      onDrop={(event) => event.currentTarget.focus()}
    >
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
          </>
        )}
        <div className="arktikum-board-toolbar-end">
          {!ganttOnly && (
            <Switcher
              size={'small'}
              value={view}
              onValueChange={handleViewChange}
            >
              <SwitcherItem value="gantt">Gantt</SwitcherItem>
              <SwitcherItem value="kanban">Kanban</SwitcherItem>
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
      <div className="arktikum-board-content">
        {view === 'kanban' ? (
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
        ) : (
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
