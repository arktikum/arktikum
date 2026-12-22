import type { GanttController, ITaskInput, TaskId, TaskStore } from '@arktikum/gantt-core'

export interface TaskPosition {
  id: TaskId
  parentId: TaskId | null
}

export interface TaskMove {
  taskId: TaskId
  parentChanged: boolean
  /** All tasks after the move, from top to bottom. */
  positions: readonly TaskPosition[]
}

/** Return false to undo the move. */
export type TaskMoveHandler = (move: TaskMove) => boolean

export function watchTaskMoves(controller: GanttController, taskStore: TaskStore, onMove: TaskMoveHandler): () => void {
  let previous = getTaskPositions(taskStore)
  let isUndoing = false

  return controller.on('tasks:moved', ({ taskId }) => {
    // Undoing is a move as well, so it fires the same event.
    if (isUndoing) {
      return
    }

    const positions = getTaskPositions(taskStore)
    const before = previous.find((position) => position.id === taskId)
    const after = positions.find((position) => position.id === taskId)
    const parentChanged = before !== undefined && before.parentId !== after?.parentId

    if (onMove({ taskId, parentChanged, positions }) || before === undefined) {
      previous = positions
      return
    }

    isUndoing = true
    controller.moveTask(taskId, before.parentId, findNextSibling(previous, before, taskStore))
    isUndoing = false
  })
}

export function applyTaskPositions<T extends ITaskInput>(tasks: readonly T[], positions: readonly TaskPosition[]): T[] {
  const remaining = new Map(tasks.map((task) => [task.id, task]))
  const moved: T[] = []

  for (const { id, parentId } of positions) {
    const task = remaining.get(id)
    if (task) {
      moved.push({ ...task, parentId })
      remaining.delete(id)
    }
  }

  return [...moved, ...remaining.values()]
}

function getTaskPositions(taskStore: TaskStore): TaskPosition[] {
  const positions: TaskPosition[] = []

  const collect = (ids: readonly TaskId[], parentId: TaskId | null): void => {
    for (const id of ids) {
      positions.push({ id, parentId })
      collect(taskStore.getChildren(id), id)
    }
  }

  // The first row is always a top-level task, so its siblings are all the top-level tasks.
  const firstId = taskStore.getAt(0)
  collect(firstId !== undefined ? taskStore.getSiblings(firstId) : [], null)
  return positions
}

function findNextSibling(positions: readonly TaskPosition[], task: TaskPosition, taskStore: TaskStore): TaskId | null {
  const next = positions
    .slice(positions.indexOf(task) + 1)
    .find((position) => position.parentId === task.parentId && taskStore.has(position.id))
  return next?.id ?? null
}
