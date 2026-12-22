import type { IDependencyInput, ITaskInput, TaskId } from '@arktikum/gantt-core'
import type { CategoryId, ITaskCategory } from '@arktikum/kanban-core'

/**
 * A task shared by the Gantt and Kanban views. The `columnId` is only used by
 * the Kanban representation; it is ignored by the Gantt representation.
 */
export interface BoardTaskInput extends ITaskInput {
  columnId?: CategoryId
}

export interface BoardModel {
  name: string
  columns: ITaskCategory[]
  tasks: BoardTaskInput[]
  dependencies?: IDependencyInput[]
  /** Kanban cards from top to bottom. One list for all columns. */
  kanbanOrder?: readonly TaskId[]
  start?: Date
  end?: Date
}
