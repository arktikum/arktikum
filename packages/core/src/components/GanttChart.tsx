import type {
  CategoryId,
  DependencyType,
  GanttController,
  IDependency,
  IDependencyInput,
  IHistory,
  IWritableHistory,
  ITaskInput,
  Task,
  TaskId,
  TimeScaleUnit,
} from '@arktikum/gantt-core'
import type { CSSProperties, MutableRefObject } from 'react'

import { bindToHistory, createGantt, DependencyGraph, TaskStore } from '@arktikum/gantt-core'
import { Gantt } from '@arktikum/gantt-react'
import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { useEffect, useMemo, useRef } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMoveHandler } from '../taskMoves.ts'
import type { TaskProgressHandler } from '../taskProgress.ts'

import { addTime, MS_PER_DAY } from '../date.ts'
import { watchTaskMoves } from '../taskMoves.ts'
import { NoTasksPlaceholder } from './NoTasksPlaceholder.tsx'

const SCROLL_PADDING_DAYS = 3

export interface GanttChartHandle {
  getZoom(): number
  setTaskCategory(taskId: TaskId, categoryId: CategoryId): void
  setZoom(zoom: number): void
}

export interface GanttChartScale {
  unit: TimeScaleUnit
  zoom: number
}

export interface GanttChartProps {
  model: ProjectModel
  settings: GanttSettings
  onReady?: (handle: GanttChartHandle | null) => void
  /** Records the changes. */
  history: IWritableHistory<GanttController>
  /** Lets the parent undo and redo the changes made in the chart. */
  historyRef: MutableRefObject<IHistory | null>
  /** Called on every step while a task is dragged. */
  onTaskDatesChange?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onTaskFinishedChange?: (taskId: TaskId, finished: boolean) => void
  /** Called on every step while the slider is dragged. */
  onTaskProgressChange?: TaskProgressHandler
  onTaskNavigation?: (taskId: TaskId) => void
  /** The lag is in days. */
  onConnectionCreated?: (predecessorId: TaskId, successorId: TaskId, type: DependencyType, lag: number) => void
  onDependenciesRemoved?: (dependencies: readonly IDependency[]) => void
  onTaskMoved?: TaskMoveHandler
  unit?: TimeScaleUnit
  zoom?: number
  /** Dragged tasks snap to days, or to hours when it's off or the scale is in hours. */
  snapToDays?: boolean
  onScaleChange?: (scale: GanttChartScale) => void
  gap?: number
  criticalPathEnabled?: boolean
  taskListCollapsed?: boolean
  taskListWidth?: number
  onTaskListWidthChange?: (width: number) => void
}

export function GanttChart({
  model,
  settings,
  onReady,
  history,
  historyRef,
  onTaskDatesChange,
  onTaskColumnChanged,
  onTaskFinishedChange,
  onTaskProgressChange,
  onTaskNavigation,
  onConnectionCreated,
  onDependenciesRemoved,
  onTaskMoved,
  unit,
  zoom,
  snapToDays = true,
  onScaleChange,
  gap,
  criticalPathEnabled = true,
  taskListCollapsed,
  taskListWidth,
  onTaskListWidthChange,
}: GanttChartProps) {
  const snapTo = snapToDays && (unit ?? settings.defaultUnit) !== 'hour' ? 'day' : 'hour'

  const { controller, taskStore } = useMemo(() => {
    const taskStore = new TaskStore()
    const dependencyGraph = new DependencyGraph()
    const start = model.start ?? new Date()
    const end = model.end ?? new Date(start.getTime() + 90 * 86_400_000)

    const controller = createGantt({
      taskStore,
      dependencyGraph,
      timeline: {
        startDate: start,
        endDate: end,
        unit: unit ?? settings.defaultUnit,
        pixelsPerUnit: zoom ?? settings.defaultZoom,
        snapTo,
        workingDays: [1, 2, 3, 4, 5],
        holidays: [],
      },
      virtualization: {
        rowHeight: settings.rowHeight,
        overscan: 8,
      },
      criticalPath: {
        enabled: false,
        slackThreshold: 0,
      },
    })

    addDependencies(dependencyGraph, model.dependencies)
    controller.addTasks(model.tasks)

    return { controller, taskStore }
    // The unit, zoom and snapping are only the initial ones here. Later changes are applied by the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new controller would lose the scroll and selection
  }, [model, settings])

  useEffect(() => {
    const current = controller.getTimelineConfig()
    const nextUnit = unit ?? current.unit
    const nextZoom = zoom ?? current.pixelsPerUnit
    if (nextUnit !== current.unit || nextZoom !== current.pixelsPerUnit) {
      controller.setTimelineConfig({ unit: nextUnit, pixelsPerUnit: nextZoom })
    }
  }, [controller, unit, zoom])

  useEffect(() => {
    if (controller.getTimelineConfig().snapTo !== snapTo) {
      controller.setTimelineConfig({ snapTo })
    }
  }, [controller, snapTo])

  const callbacks = {
    onConnectionCreated,
    onDependenciesRemoved,
    onScaleChange,
    onTaskColumnChanged,
    onTaskDatesChange,
    onTaskMoved,
    onTaskProgressChange,
  }
  // The subscriptions below must survive new callbacks, or the undo history would be lost.
  const callbacksRef = useRef(callbacks)

  useEffect(() => {
    callbacksRef.current = callbacks
  })

  useEffect(
    () =>
      controller.on('timeline:changed', ({ config }) =>
        callbacksRef.current.onScaleChange?.({ unit: config.unit, zoom: config.pixelsPerUnit })
      ),
    [controller]
  )

  useEffect(() => {
    controller.setCriticalPathEnabled(criticalPathEnabled)
  }, [controller, criticalPathEnabled])

  useEffect(() => {
    const boundHistory = bindToHistory(controller, history)
    historyRef.current = boundHistory
    return () => {
      boundHistory.dispose()
      historyRef.current = null
    }
  }, [controller, history, historyRef])

  useEffect(
    () =>
      controller.on('tasks:updated', ({ taskId, change: { previous, current } }) => {
        const { onTaskColumnChanged, onTaskDatesChange, onTaskProgressChange } = callbacksRef.current
        const dates = getDates(current)
        if (dates && !isSameDates(dates, getDates(previous))) {
          onTaskDatesChange?.(taskId, dates.startDate, dates.endDate)
        }
        if (current.type === 'task' && previous.type === 'task' && current.progress !== previous.progress) {
          onTaskProgressChange?.(taskId, current.progress)
        }
        if (previous.categoryId !== current.categoryId) {
          onTaskColumnChanged?.(taskId, current.categoryId ?? UNASSIGNED_CATEGORY_ID)
        }
      }),
    [controller]
  )

  useEffect(
    () =>
      controller.on('dependencies:added', ({ dependencies }) => {
        for (const { predecessorId, successorId, type, lag } of dependencies) {
          callbacksRef.current.onConnectionCreated?.(predecessorId, successorId, type, lag / MS_PER_DAY)
        }
      }),
    [controller]
  )

  useEffect(
    () =>
      controller.on('dependencies:removed', ({ dependencies }) =>
        callbacksRef.current.onDependenciesRemoved?.(dependencies)
      ),
    [controller]
  )

  useEffect(
    () => watchTaskMoves(controller, taskStore, (move) => callbacksRef.current.onTaskMoved?.(move) ?? true),
    [controller, taskStore]
  )

  useEffect(() => {
    onReady?.({
      setZoom: (nextZoom) => controller.setZoom(nextZoom),
      setTaskCategory: (taskId, categoryId) => controller.updateTask(taskId, { categoryId }),
      getZoom: () => controller.getTimelineConfig().pixelsPerUnit,
    })

    return () => onReady?.(null)
  }, [controller, onReady])

  useEffect(() => {
    const firstStart = computeFirstTaskStart(model.tasks)
    if (firstStart === null) {
      return
    }

    const target = addTime(firstStart, -SCROLL_PADDING_DAYS, 'd')
    let scrolled = false

    // Wait until the viewport has a real size (set by the React Gantt's
    // ResizeObserver) before computing the horizontal scroll offset.
    const unsubscribe = controller.on('viewport:changed', () => {
      if (scrolled) {
        return
      }
      const viewport = controller.viewport
      if (viewport.width <= 0 || viewport.height <= 0) {
        return
      }

      scrolled = true
      unsubscribe()
      controller.scrollToDate(target, 'start')
    })

    return unsubscribe
  }, [controller, model.tasks])

  const listWidth = taskListWidth ?? settings.listWidth

  const cssVars = {
    '--gantt-row-height': `${settings.rowHeight}px`,
  } as CSSProperties

  const taskListControlled = taskListCollapsed !== undefined
  const showTaskList = !taskListControlled || !taskListCollapsed

  return (
    <div
      className="gantt-view-chart"
      style={cssVars}
    >
      <Gantt
        controller={controller}
        taskStore={taskStore}
        taskListCollapsible={!taskListControlled}
        defaultTaskListCollapsed={true}
      >
        <Gantt.Container gap={gap}>
          {showTaskList && (
            <Gantt.TaskList
              title={""}
              categories={model.categories}
              variant={'island'}
              width={listWidth}
              onWidthChange={onTaskListWidthChange}
              onNavigate={onTaskNavigation}
              emptyPlaceholder={<NoTasksPlaceholder />}
            />
          )}
          <Gantt.Chart>
            <Gantt.TimelineHeader />
            <Gantt.ScrollContainer>
              <Gantt.Grid />
              <Gantt.TaskBars
                onTaskFinishedChange={onTaskFinishedChange}
              />
              <Gantt.Dependencies />
            </Gantt.ScrollContainer>
          </Gantt.Chart>
        </Gantt.Container>
      </Gantt>
    </div>
  )
}

interface TaskDates {
  startDate: Date
  endDate: Date
}

/** The dates of a summary come from its children. */
function getDates(task: Task): TaskDates | null {
  switch (task.type) {
    case 'summary':
      return null
    case 'milestone':
      return { startDate: task.date, endDate: task.date }
    case 'task':
      return task
  }
}

function isSameDates(a: TaskDates, b: TaskDates | null): boolean {
  return a.startDate.getTime() === b?.startDate.getTime() && a.endDate.getTime() === b.endDate.getTime()
}

function addDependencies(graph: DependencyGraph, dependencies: readonly IDependencyInput[]): void {
  for (const dependency of dependencies) {
    try {
      graph.add(dependency)
    } catch {
      // The graph throws on a circular dependency. It is skipped, so the rest of the project is still shown.
    }
  }
}

function computeFirstTaskStart(tasks: readonly ITaskInput[]): Date | null {
  let earliest: number | null = null

  for (const task of tasks) {
    const start = task.startDate
    if (start === undefined) {
      continue
    }

    const date = start instanceof Date ? start : new Date(start)
    if (Number.isNaN(date.getTime())) {
      continue
    }

    const time = date.getTime()
    if (earliest === null || time < earliest) {
      earliest = time
    }
  }

  return earliest === null ? null : new Date(earliest)
}
