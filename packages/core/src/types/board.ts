import type { IDependencyInput, ITaskInput, TaskId } from '@arktikum/gantt-core'
import type { CategoryId, ITag, ITaskCategory, TagId } from '@arktikum/kanban-core'

/**
 * A task shared by the Gantt and Kanban views. The `columnId` is the Kanban
 * column of the task, and its category in the Gantt task list.
 */
export interface BoardTaskInput extends ITaskInput {
  columnId?: CategoryId
  tags?: readonly TagId[]
  /** The task has no dates yet. The given ones are only for the Gantt chart, which can't show a task without them. */
  undated?: boolean
}

export interface BoardModel {
  name: string
  columns: ITaskCategory[]
  /** Colors of the tags that the tasks use. */
  tags?: readonly ITag[]
  tasks: BoardTaskInput[]
  dependencies?: IDependencyInput[]
  /** Kanban cards from top to bottom. One list for all columns. */
  kanbanOrder?: readonly TaskId[]
  start?: Date
  end?: Date
}
