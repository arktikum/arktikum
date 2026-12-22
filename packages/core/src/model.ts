import type { DependencyType, IDependencyInput, ITaskInput, TimeScaleUnit } from '@arktikum/gantt-core'

export interface TaskDependency {
  name: string
  type: DependencyType
  lag: number
}

export interface TaskMeta {
  name?: string
  start?: string
  end?: string
  progress?: number
  type?: 'task' | 'milestone' | 'summary'
  category?: 'todo' | 'in-progress' | 'done'
  depends?: TaskDependency[]
  dependencies?: TaskDependency[]
}

export interface GanttFileMeta {
  folder?: string
  zoom?: number
  unit?: TimeScaleUnit
  /** Paths relative to the project folder, from top to bottom. */
  order?: string[]
  /** Kanban cards from top to bottom, as paths relative to the project folder. One list for all columns. */
  kanbanOrder?: string[]
}

export interface ProjectModel {
  id: string
  name: string
  start?: Date
  end?: Date
  tasks: ITaskInput[]
  dependencies: IDependencyInput[]
}
