import type { TaskId } from '@arktikum/gantt-core'
import type { CategoryId, IHistory, ITaskCategory, IWritableHistory, KanbanController } from '@arktikum/kanban-core'
import type { MutableRefObject } from 'react'

import { EmptyPlaceholder } from '@arktikum/components-react'
import { bindToHistory, createKanban, UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'
import { Kanban } from '@arktikum/kanban-react'
import { useCallback, useEffect, useMemo, useRef } from 'react'

import type { GanttSettings } from '../settings.ts'
import type { BoardModel } from '../types/board.ts'

import { getKanbanOrder, sortByKanbanOrder } from '../kanbanOrder.ts'
import { NoTasksPlaceholder } from './NoTasksPlaceholder.tsx'

export type ColumnRemoveHandler = (column: ITaskCategory, taskCount: number) => boolean | Promise<boolean>

export interface KanbanChartProps {
  model: BoardModel
  settings: GanttSettings
  gap?: number
  /** Records the changes. */
  history: IWritableHistory<KanbanController>
  /** Lets the parent undo and redo the changes made on the board. */
  historyRef: MutableRefObject<IHistory | null>
  sidebarCollapsed?: boolean
  sidebarWidth?: number
  onSidebarWidthChange?: (width: number) => void
  /** Not called when a card is moved inside its column. */
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onKanbanOrderChanged?: (order: readonly TaskId[]) => void
  onTaskNavigation?: (taskId: TaskId) => void
  onColumnRemove?: ColumnRemoveHandler
}

export function KanbanChart({
  model,
  settings,
  gap,
  history,
  historyRef,
  sidebarCollapsed = false,
  sidebarWidth,
  onSidebarWidthChange,
  onTaskColumnChanged,
  onKanbanOrderChanged,
  onTaskNavigation,
  onColumnRemove,
}: KanbanChartProps) {
  const controller = useMemo(() => {
    const kanban = createKanban({ columns: model.columns, tags: model.tags })

    for (const task of sortByKanbanOrder(model.tasks, model.kanbanOrder ?? [])) {
      if (task.type === 'summary') {
        continue
      }
      kanban.addTask(task, task.columnId)
    }

    return kanban
  }, [model])

  useEffect(() => {
    const boundHistory = bindToHistory(controller, history)
    historyRef.current = boundHistory
    return () => {
      boundHistory.dispose()
      historyRef.current = null
    }
  }, [controller, history, historyRef])

  const onTaskColumnChangedRef = useRef(onTaskColumnChanged)

  useEffect(() => {
    onTaskColumnChangedRef.current = onTaskColumnChanged
  }, [onTaskColumnChanged])

  useEffect(() => {
    const taskColumns = new Map(model.tasks.map((task) => [task.id, task.columnId]))

    return controller.on('tasks:moved', ({ taskId, columnId }) => {
      if (columnId === null || taskColumns.get(taskId) === columnId) {
        return
      }
      taskColumns.set(taskId, columnId)
      onTaskColumnChangedRef.current?.(taskId, columnId)
    })
  }, [controller, model])

  const onKanbanOrderChangedRef = useRef(onKanbanOrderChanged)

  useEffect(() => {
    onKanbanOrderChangedRef.current = onKanbanOrderChanged
  }, [onKanbanOrderChanged])

  useEffect(
    () => controller.on('tasks:moved', () => onKanbanOrderChangedRef.current?.(getKanbanOrder(controller))),
    [controller]
  )

  const handleColumnRemove = useCallback(
    async (columnId: CategoryId) => {
      const column = controller.getColumn(columnId)
      if (column && (await onColumnRemove?.(column, controller.getColumnTasks(columnId).length))) {
        removeColumn(controller, columnId)
      }
    },
    [controller, onColumnRemove]
  )

  const listWidth = sidebarWidth ?? settings.listWidth
  const hasTasks = model.tasks.some((task) => task.type !== 'summary')

  return (
    <Kanban
      controller={controller}
      sidebarCollapsible={false}
    >
      <Kanban.Container gap={gap}>
        {!sidebarCollapsed && (
          <Kanban.Sidebar
            title={""}
            width={listWidth}
            variant={'island'}
            onWidthChange={onSidebarWidthChange}
            onTaskNavigation={onTaskNavigation}
            emptyPlaceholder={
              hasTasks ? (
                <EmptyPlaceholder title="No unassigned tasks">Tasks without a column appear here.</EmptyPlaceholder>
              ) : (
                <NoTasksPlaceholder />
              )
            }
          />
        )}
        <Kanban.Board
          onTaskNavigation={onTaskNavigation}
          onColumnRemove={onColumnRemove && ((columnId) => void handleColumnRemove(columnId))}
        />
      </Kanban.Container>
    </Kanban>
  )
}

function removeColumn(controller: KanbanController, columnId: CategoryId): void {
  const target =
    controller.getColumn(UNASSIGNED_CATEGORY_ID) ?? controller.getColumns().find((column) => column.id !== columnId)

  // `removeColumn` moves the tasks to the first column without any events, so they are moved explicitly before it.
  if (target) {
    for (const task of controller.getColumnTasks(columnId)) {
      controller.moveTask(task.id, target.id)
    }
  }
  controller.removeColumn(columnId)
}
