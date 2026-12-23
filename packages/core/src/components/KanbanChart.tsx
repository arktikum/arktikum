import type { TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'

import { createKanban } from '@arktikum/kanban-core'
import { Kanban } from '@arktikum/kanban-react'
import { useEffect, useMemo, useRef } from 'react'

import type { GanttSettings } from '../settings.ts'
import type { BoardModel } from '../types/board.ts'

import { getKanbanOrder, sortByKanbanOrder } from '../kanbanOrder.ts'

export interface KanbanChartProps {
  model: BoardModel
  settings: GanttSettings
  gap?: number
  sidebarCollapsed?: boolean
  sidebarWidth?: number
  onSidebarWidthChange?: (width: number) => void
  /** Not called when a card is moved inside its column. */
  onTaskColumnChanged?: (taskId: TaskId, columnId: CategoryId) => void
  onKanbanOrderChanged?: (order: readonly TaskId[]) => void
  onTaskNavigation?: (taskId: TaskId) => void
}

export function KanbanChart({
  model,
  settings,
  gap,
  sidebarCollapsed = false,
  sidebarWidth,
  onSidebarWidthChange,
  onTaskColumnChanged,
  onKanbanOrderChanged,
  onTaskNavigation,
}: KanbanChartProps) {
  const controller = useMemo(() => {
    const kanban = createKanban({ columns: model.columns })

    for (const task of sortByKanbanOrder(model.tasks, model.kanbanOrder ?? [])) {
      if (task.type === 'summary') {
        continue
      }
      kanban.addTask(task, task.columnId)
    }

    return kanban
  }, [model])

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

  const listWidth = sidebarWidth ?? settings.listWidth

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
          />
        )}
        <Kanban.Board onTaskNavigation={onTaskNavigation} />
      </Kanban.Container>
    </Kanban>
  )
}
