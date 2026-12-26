import type { TaskMeta } from '@arktikum/arktikum-core'

export type TaskMetaPatch = Partial<TaskMeta>

export type TaskPropertyKey = 'start' | 'end' | 'depends'

/** Names of the note properties, and how to read them. */
export interface TaskProperties extends Record<TaskPropertyKey, string> {
  /** The end date is the last day of the task, and not the day after it. */
  endIsLastDay: boolean
}

export const DEFAULT_TASK_PROPERTIES: TaskProperties = {
  start: 'start',
  end: 'end',
  depends: 'depends',
  endIsLastDay: true,
}
