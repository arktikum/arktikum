import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { IDependencyInput } from '@arktikum/gantt-core'
import type { ITaskCategory } from '@arktikum/kanban-core'

const DAY = 24 * 60 * 60 * 1000

export const BOARD_COLUMNS: ITaskCategory[] = [
  { id: 'todo', title: 'To Do', color: '#8b8b8b' },
  { id: 'in-progress', title: 'In Progress', color: '#8b5cf6' },
  { id: 'done', title: 'Done', color: '#10b981' },
]

export function generateBoardData(): BoardModel {
  const start = new Date('2024-01-01')

  const tasks: BoardTaskInput[] = [
    {
      id: 'requirements',
      name: 'Requirements',
      startDate: start,
      endDate: new Date(start.getTime() + 5 * DAY),
      progress: 100,
      columnId: 'done',
    },
    {
      id: 'design',
      name: 'Design',
      startDate: new Date(start.getTime() + 6 * DAY),
      endDate: new Date(start.getTime() + 12 * DAY),
      progress: 60,
      columnId: 'done',
    },
    {
      id: 'development',
      name: 'Development',
      startDate: new Date(start.getTime() + 13 * DAY),
      endDate: new Date(start.getTime() + 25 * DAY),
      progress: 0,
      columnId: 'in-progress',
    },
    {
      id: 'testing',
      name: 'Testing',
      startDate: new Date(start.getTime() + 20 * DAY),
      endDate: new Date(start.getTime() + 28 * DAY),
      progress: 0,
      columnId: 'todo',
    },
    {
      id: 'launch',
      name: 'Launch',
      type: 'milestone',
      startDate: new Date(start.getTime() + 29 * DAY),
      columnId: 'todo',
    },
  ]

  const dependencies: IDependencyInput[] = [
    { predecessorId: 'requirements', successorId: 'design' },
    { predecessorId: 'design', successorId: 'development' },
    { predecessorId: 'development', successorId: 'testing' },
    { predecessorId: 'testing', successorId: 'launch' },
  ]

  return {
    name: 'Arktikum',
    columns: BOARD_COLUMNS,
    tasks,
    dependencies,
    start: new Date(start.getTime() - 2 * DAY),
    end: new Date(start.getTime() + 32 * DAY),
  }
}
