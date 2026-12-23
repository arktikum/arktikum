import type { GanttController, TaskId, TaskStore } from '@arktikum/gantt-core'

export type TaskProgressHandler = (taskId: TaskId, progress: number) => void

export function watchTaskProgress(
  controller: GanttController,
  taskStore: TaskStore,
  taskIds: readonly TaskId[],
  onChange: TaskProgressHandler
): () => void {
  const getProgress = (taskId: TaskId): number | undefined => {
    const task = taskStore.get(taskId)
    return task?.type === 'task' ? task.progress : undefined
  }
  const previous = new Map(taskIds.map((taskId) => [taskId, getProgress(taskId)]))

  return controller.on('tasks:updated', ({ taskIds: updatedIds }) => {
    for (const taskId of updatedIds) {
      const progress = getProgress(taskId)
      if (progress !== undefined && progress !== previous.get(taskId)) {
        previous.set(taskId, progress)
        onChange(taskId, progress)
      }
    }
  })
}
