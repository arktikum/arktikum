import type { DependencyType, IDependency, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import {
  Button,
  CollapseIcon,
  CriticalPathIcon,
  CriticalPathOutlineIcon,
  ExpandIcon,
  GitHubIcon,
  GroupButton,
  IconButton,
  LinkIcon,
  Logo,
  Select,
  Separator,
  Switcher,
  SwitcherItem,
} from '@arktikum/components-react'
import { type ChangeEvent, useCallback, useMemo, useRef, useState } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMove, TaskMoveHandler } from '../taskMoves.ts'
import type { TaskProgressHandler } from '../taskProgress.ts'
import type { BoardModel } from '../types/board.ts'
import type { GanttChartHandle } from './GanttChart.tsx'
import type { ColumnRemoveHandler } from './KanbanChart.tsx'

import { DEFAULT_SETTINGS, TIME_SCALE_UNIT_LABELS, TIME_SCALE_UNITS } from '../settings.ts'
import { applyTaskPositions } from '../taskMoves.ts'
import { GanttChart } from './GanttChart.tsx'
import { KanbanChart } from './KanbanChart.tsx'

import './board.css'

export type BoardView = 'gantt' | 'kanban'
export type BoardTheme = 'light' | 'dark'

export interface BoardViewState {
  view: BoardView
  sidebarCollapsed: boolean
  sidebarWidth: number
  criticalPathEnabled: boolean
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
  model: BoardModel
  settings?: GanttSettings
  theme?: BoardTheme
  initialState?: Partial<BoardViewState>
  branded?: boolean
  onThemeChange?: (theme: BoardTheme) => void
  onStateChange?: (changes: Partial<BoardViewState>) => void
  onReady?: (handle: GanttChartHandle | null) => void
  onTaskDragEnd?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onTaskProgressChange?: TaskProgressHandler
  onTaskMoved?: TaskMoveHandler
  onConnectionCreated?: (predecessorId: TaskId, successorId: TaskId, type: DependencyType) => void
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
  branded,
  onThemeChange,
  onStateChange,
  onReady,
  onTaskDragEnd,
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
    unit: initialState?.unit,
    zoom: initialState?.zoom,
  }))
  const { view, sidebarCollapsed, sidebarWidth, criticalPathEnabled, unit, zoom } = state
  const selectedUnit = unit ?? settings.defaultUnit
  const chartHandleRef = useRef<GanttChartHandle | null>(null)

  const updateState = useCallback(
    (changes: Partial<BoardViewState>) => {
      setState((current) => ({ ...current, ...changes }))
      onStateChange?.(changes)
    },
    [onStateChange]
  )

  // The model's tasks, Kanban order and columns with the user's changes applied.
  const latestRef = useRef({ model, tasks: model.tasks, kanbanOrder: model.kanbanOrder, columns: model.columns })

  // Recomputed on view change, because the next view is built from the model and has to include the changes.
  const currentModel = useMemo(() => {
    if (latestRef.current.model !== model) {
      latestRef.current = { model, tasks: model.tasks, kanbanOrder: model.kanbanOrder, columns: model.columns }
    }
    const { tasks, kanbanOrder, columns } = latestRef.current
    return { ...model, tasks, kanbanOrder, columns }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, view])

  const ganttModel = useMemo(() => toGanttModel(currentModel), [currentModel])

  const handleTaskDragEnd = useCallback(
    (taskId: TaskId, startDate: Date, endDate: Date) => {
      latestRef.current.tasks = latestRef.current.tasks.map((task) =>
        task.id === taskId ? { ...task, startDate, endDate } : task
      )
      onTaskDragEnd?.(taskId, startDate, endDate)
    },
    [onTaskDragEnd]
  )

  const handleTaskMoved = useCallback(
    (move: TaskMove): boolean => {
      const isAccepted = onTaskMoved?.(move) ?? true
      if (isAccepted) {
        latestRef.current.tasks = applyTaskPositions(latestRef.current.tasks, move.positions)
      }
      return isAccepted
    },
    [onTaskMoved]
  )

  const handleTaskProgressChange = useCallback<TaskProgressHandler>(
    (taskId, progress) => {
      latestRef.current.tasks = latestRef.current.tasks.map((task) =>
        task.id === taskId ? { ...task, progress } : task
      )
      onTaskProgressChange?.(taskId, progress)
    },
    [onTaskProgressChange]
  )

  const handleTaskColumnChanged = useCallback(
    (taskId: TaskId, columnId: CategoryId) => {
      latestRef.current.tasks = latestRef.current.tasks.map((task) =>
        task.id === taskId ? { ...task, columnId } : task
      )
      onTaskColumnChanged?.(taskId, columnId)
    },
    [onTaskColumnChanged]
  )

  const handleTaskFinishedChange = useCallback(
    (taskId: TaskId, finished: boolean) => {
      const columnId = finished ? DONE_COLUMN_ID : IN_PROGRESS_COLUMN_ID
      // The columns come from the project, so it may not have this one.
      if (!latestRef.current.columns.some((column) => column.id === columnId)) {
        return
      }
      chartHandleRef.current?.setTaskCategory(taskId, columnId)
      handleTaskColumnChanged(taskId, columnId)
    },
    [handleTaskColumnChanged]
  )

  const handleKanbanOrderChanged = useCallback(
    (order: readonly TaskId[]) => {
      latestRef.current.kanbanOrder = order
      onKanbanOrderChanged?.(order)
    },
    [onKanbanOrderChanged]
  )

  const handleColumnRemove = useCallback<ColumnRemoveHandler>(
    async (column, taskCount) => {
      const isAccepted = (await onColumnRemove?.(column, taskCount)) ?? false
      if (isAccepted) {
        latestRef.current.columns = latestRef.current.columns.filter(({ id }) => id !== column.id)
      }
      return isAccepted
    },
    [onColumnRemove]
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
    <div className="arktikum-board">
      <div className="arktikum-board-toolbar">
        {branded && <Logo size={'small'} />}
        <IconButton
          onClick={toggleSidebar}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ExpandIcon /> : <CollapseIcon />}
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
          <Switcher
            size={'small'}
            value={view}
            onValueChange={handleViewChange}
          >
            <SwitcherItem value="gantt">Gantt</SwitcherItem>
            <SwitcherItem value="kanban">Kanban</SwitcherItem>
          </Switcher>
          {branded && onThemeChange && (
            <IconButton
              onClick={toggleTheme}
              title={theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
            >
              {theme === 'light' ? '☾' : '☀'}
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
            unit={unit}
            zoom={zoom}
            onScaleChange={updateState}
            onReady={handleChartReady}
            onTaskDragEnd={handleTaskDragEnd}
            onTaskMoved={handleTaskMoved}
            onConnectionCreated={onConnectionCreated}
            onDependenciesRemoved={onDependenciesRemoved}
            onTaskFinishedChange={handleTaskFinishedChange}
            onTaskProgressChange={handleTaskProgressChange}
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
