import type { TaskId } from '@arktikum/gantt-core'
import type { KanbanController } from '@arktikum/kanban-core'

import type { BoardTaskInput } from './types/board.ts'

/** All cards from top to bottom, column by column. */
export function getKanbanOrder(controller: KanbanController): TaskId[] {
  return controller.getColumns().flatMap((column) => controller.getColumnTasks(column.id).map((task) => task.id))
}

/** Tasks missing from the order keep their relative order and go last. */
export function sortByKanbanOrder(tasks: readonly BoardTaskInput[], order: readonly TaskId[]): BoardTaskInput[] {
  const positions = new Map<TaskId | undefined, number>(order.map((id, index) => [id, index]))
  const positionOf = (task: BoardTaskInput): number => positions.get(task.id) ?? order.length

  return tasks.toSorted((a, b) => positionOf(a) - positionOf(b))
}
