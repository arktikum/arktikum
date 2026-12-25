import type { TaskMeta } from '@arktikum/arktikum-core'

export type TaskMetaPatch = Partial<TaskMeta>

/** Names of the note properties. */
export interface TaskProperties {
  start: string
  end: string
  depends: string
}

export const DEFAULT_TASK_PROPERTIES: TaskProperties = { start: 'start', end: 'end', depends: 'depends' }
