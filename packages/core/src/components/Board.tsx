import type { TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { Button, CollapseIcon, ExpandIcon, IconButton, Separator, Switcher, SwitcherItem } from '@arktikum/components-react'
import { useCallback, useMemo, useRef, useState } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMove } from '../taskMoves.ts'
import type { BoardModel } from '../types/board.ts'
import type { GanttChartHandle, GanttChartProps } from './GanttChart.tsx'
import type { KanbanChartProps } from './KanbanChart.tsx'

import { DEFAULT_SETTINGS } from '../settings.ts'
import { applyTaskPositions } from '../taskMoves.ts'
import { GanttChart } from './GanttChart.tsx'
import { KanbanChart } from './KanbanChart.tsx'

import './board.css'

export type BoardView = 'gantt' | 'kanban'

const MIN_ZOOM = 5
const MAX_ZOOM = 200
const GAP = 8

export interface BoardProps extends Omit<GanttChartProps, 'model' | 'settings' | 'taskListCollapsed'> {
  model: BoardModel
  defaultView?: BoardView
  settings?: GanttSettings
  view?: BoardView
  onViewChange?: (view: BoardView) => void
  onTaskColumnChanged?: KanbanChartProps['onTaskColumnChanged']
  onKanbanOrderChanged?: KanbanChartProps['onKanbanOrderChanged']
}

export function Board({
  model,
  defaultView = 'gantt',
  settings = DEFAULT_SETTINGS,
  view: viewProp,
  onViewChange,
  onTaskColumnChanged,
  onKanbanOrderChanged,
  ...ganttProps
}: BoardProps) {
  const { onReady, onTaskMoved, ...chartProps } = ganttProps
  const [internalView, setInternalView] = useState<BoardView>(defaultView)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true)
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
        <IconButton
          onClick={toggleSidebar}
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ExpandIcon /> : <CollapseIcon />}
        </IconButton>
        <Separator/>
        <Switcher
          size={'small'}
          value={view}
          onValueChange={handleViewChange}
        >
          <SwitcherItem value="gantt">Gantt</SwitcherItem>
          <SwitcherItem value="kanban">Kanban</SwitcherItem>
        </Switcher>
        {view === 'gantt' && (
          <>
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
          />
        ) : (
          <GanttChart
            model={ganttModel}
            settings={settings}
            gap={GAP}
            {...chartProps}
            onReady={handleChartReady}
            onTaskMoved={handleTaskMoved}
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
    tasks: model.tasks,
    dependencies: model.dependencies ?? [],
  }
}
