import type { DependencyType, IDependencyInput, ITaskCategory, ITaskInput, TimeScaleUnit } from '@arktikum/gantt-core'

export interface TaskDependency {
  name: string
  type: DependencyType
  lag: number
}

export interface TaskMeta {
  name?: string
  start?: string
  /** The day after the last day of the task, or an exact time. */
  end?: string
  progress?: number
  type?: 'task' | 'milestone' | 'summary'
  /** Id of the task's Kanban column. */
  category?: string
  tags?: string[]
  depends?: TaskDependency[]
}

export interface KanbanColumn {
  id: string
  name: string
  color: string
}

export interface GanttFileMeta {
  folder?: string
  /** Used until the user changes the zoom or the unit on the board. */
  zoom?: number
  unit?: TimeScaleUnit
  /** Paths relative to the project folder, from top to bottom. */
  order?: string[]
  /** Kanban cards from top to bottom, as paths relative to the project folder. One list for all columns. */
  kanbanOrder?: string[]
  /** Kanban columns from left to right. */
  columns?: readonly KanbanColumn[]
}

export interface ProjectModel {
  id: string
  name: string
  start?: Date
  end?: Date
  tasks: ITaskInput[]
  /** Shown in the task list, matched by the `categoryId` of a task. */
  categories?: readonly ITaskCategory[]
  dependencies: IDependencyInput[]
}
