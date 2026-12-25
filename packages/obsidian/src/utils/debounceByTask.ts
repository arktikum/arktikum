import type { TaskId } from '@arktikum/gantt-core'

import { debounce, type Debouncer } from 'obsidian'

/** Every task has its own timer, so a change of one task doesn't cancel the pending call of another. */
export function debounceByTask<T extends unknown[]>(callback: (taskId: TaskId, ...args: T) => void, timeout: number) {
  const debouncers = new Map<TaskId, Debouncer<[TaskId, ...T], void>>()

  const debounced = (taskId: TaskId, ...args: T): void => {
    const debouncer = debouncers.get(taskId) ?? debounce(callback, timeout, true)
    debouncers.set(taskId, debouncer)
    debouncer(taskId, ...args)
  }

  return Object.assign(debounced, { run: () => debouncers.forEach((debouncer) => debouncer.run()) })
}
