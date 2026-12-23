import type { DependencyType, IDependency, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import {
  Button,
  CollapseIcon,
  CriticalPathIcon,
  CriticalPathOutlineIcon,
  ExpandIcon,
  GitHubIcon,
  IconButton,
  LinkIcon,
  Logo,
  Separator,
  Switcher,
  SwitcherItem,
} from '@arktikum/components-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMove, TaskMoveHandler } from '../taskMoves.ts'
import type { BoardModel } from '../types/board.ts'
import type { GanttChartHandle } from './GanttChart.tsx'

import { DEFAULT_SETTINGS } from '../settings.ts'
import { applyTaskPositions } from '../taskMoves.ts'
import { GanttChart } from './GanttChart.tsx'
import { KanbanChart } from './KanbanChart.tsx'

import './board.css'

export type BoardView = 'gantt' | 'kanban'
export type BoardTheme = 'light' | 'dark'

const MIN_ZOOM = 5
const MAX_ZOOM = 200
const GAP = 8
const IN_PROGRESS_COLUMN_ID: CategoryId = 'in-progress'
const DONE_COLUMN_ID: CategoryId = 'done'
const GITHUB_URL = 'https://github.com/arktikum/arktikum'

export interface BoardProps {
  model: BoardModel
  defaultView?: BoardView
  settings?: GanttSettings
  theme?: BoardTheme
  view?: BoardView
  unit?: TimeScaleUnit
  zoom?: number
  branded?: boolean
  onThemeChange?: (theme: BoardTheme) => void
  onViewChange?: (view: BoardView) => void
  onReady?: (handle: GanttChartHandle | null) => void
  onTaskDragEnd?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onTaskMoved?: TaskMoveHandler
  onConnectionCreated?: (predecessorId: TaskId, successorId: TaskId, type: DependencyType) => void
  onDependenciesRemoved?: (dependencies: readonly IDependency[]) => void
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onKanbanOrderChanged?: (order: readonly TaskId[]) => void
  /** Called when the user asks to open a task from its Kanban card. */
  onTaskNavigation?: (taskId: TaskId) => void
}

export function Board({
  model,
  defaultView = 'gantt',
  settings = DEFAULT_SETTINGS,
  theme = 'light',
  view: viewProp,
  unit,
  zoom,
  branded,
  onThemeChange,
  onViewChange,
  onReady,
  onTaskDragEnd,
  onTaskMoved,
  onConnectionCreated,
  onDependenciesRemoved,
  onTaskColumnChanged,
  onKanbanOrderChanged,
  onTaskNavigation,
}: BoardProps) {
  const [internalView, setInternalView] = useState<BoardView>(defaultView)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true)
  const [criticalPathEnabled, setCriticalPathEnabled] = useState(false)
  const [sidebarWidth, setSidebarWidth] = useState(settings.listWidth)
  const chartHandleRef = useRef<GanttChartHandle | null>(null)

  const view = viewProp ?? internalView

  // The model's tasks and Kanban order with the user's moves applied.
  const latestRef = useRef({ model, tasks: model.tasks, kanbanOrder: model.kanbanOrder })

  // Recomputed on view change, because the next view is built from the model and has to include the moves.
  const currentModel = useMemo(() => {
    if (latestRef.current.model !== model) {
      latestRef.current = { model, tasks: model.tasks, kanbanOrder: model.kanbanOrder }
    }
    return { ...model, tasks: latestRef.current.tasks, kanbanOrder: latestRef.current.kanbanOrder }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, view])

  const ganttModel = useMemo(() => toGanttModel(currentModel), [currentModel])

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
      if (!model.columns.some((column) => column.id === columnId)) {
        return
      }
      chartHandleRef.current?.setTaskCategory(taskId, columnId)
      handleTaskColumnChanged(taskId, columnId)
    },
    [handleTaskColumnChanged, model]
  )

  const handleKanbanOrderChanged = useCallback(
    (order: readonly TaskId[]) => {
      latestRef.current.kanbanOrder = order
      onKanbanOrderChanged?.(order)
    },
    [onKanbanOrderChanged]
  )

  const handleViewChange = useCallback(
    (value: string) => {
      const next: BoardView = value === 'kanban' ? 'kanban' : 'gantt'
      if (viewProp === undefined) {
        setInternalView(next)
      }
      onViewChange?.(next)
    },
    [onViewChange, viewProp]
  )

  const handleChartReady = useCallback(
    (handle: GanttChartHandle | null) => {
      chartHandleRef.current = handle
      onReady?.(handle)
    },
    [onReady]
  )

  const toggleSidebar = useCallback(() => {
    setSidebarCollapsed((collapsed) => !collapsed)
  }, [])

  const toggleCriticalPath = useCallback(() => {
    setCriticalPathEnabled((enabled) => !enabled)
  }, [])

  const toggleTheme = useCallback(() => {
    onThemeChange?.(theme === 'light' ? 'dark' : 'light')
  }, [onThemeChange, theme])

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
  const goToToday = useCallback(() => chartHandleRef.current?.scrollToToday(), [])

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
            <Button
              variant="icon"
              className="arktikum-board-toolbar-text"
              onClick={goToToday}
              title="Scroll to today"
            >
              Today
            </Button>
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
            onSidebarWidthChange={setSidebarWidth}
            onTaskColumnChanged={handleTaskColumnChanged}
            onKanbanOrderChanged={handleKanbanOrderChanged}
            onTaskNavigation={onTaskNavigation}
          />
        ) : (
          <GanttChart
            model={ganttModel}
            settings={settings}
            gap={GAP}
            unit={unit}
            zoom={zoom}
            onReady={handleChartReady}
            onTaskDragEnd={onTaskDragEnd}
            onTaskMoved={handleTaskMoved}
            onConnectionCreated={onConnectionCreated}
            onDependenciesRemoved={onDependenciesRemoved}
            onTaskFinishedChange={handleTaskFinishedChange}
            criticalPathEnabled={criticalPathEnabled}
            taskListCollapsed={sidebarCollapsed}
            taskListWidth={sidebarWidth}
            onTaskListWidthChange={setSidebarWidth}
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
