import type { TaskId } from '@arktikum/gantt-core'

export type TaskProgressHandler = (taskId: TaskId, progress: number) => void
