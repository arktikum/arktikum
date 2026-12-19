import type { ProjectModel } from '@arktikum/arktikum-core'
import type { IDependencyInput, ITaskInput } from '@arktikum/gantt-core'

const DAY = 24 * 60 * 60 * 1000

export function generateMockData(): ProjectModel {
  const start = new Date('2024-01-01')

  const tasks: ITaskInput[] = [
    { id: 'project', name: 'Arktikum', type: 'summary' },
    { id: 'planning', name: 'Planning', type: 'summary', parentId: 'project' },
    {
      id: 'requirements',
      name: 'Requirements',
      parentId: 'planning',
      startDate: start,
      endDate: new Date(start.getTime() + 5 * DAY),
      progress: 100,
    },
    {
      id: 'design',
      name: 'Design',
      parentId: 'planning',
      startDate: new Date(start.getTime() + 6 * DAY),
      endDate: new Date(start.getTime() + 12 * DAY),
      progress: 60,
    },
    {
      id: 'development',
      name: 'Development',
      parentId: 'planning',
      startDate: new Date(start.getTime() + 13 * DAY),
      endDate: new Date(start.getTime() + 25 * DAY),
      progress: 0,
    },
    {
      id: 'launch',
      name: 'Launch',
      type: 'milestone',
      parentId: 'project',
      startDate: new Date(start.getTime() + 26 * DAY),
    },
  ]

  const dependencies: IDependencyInput[] = [
    { predecessorId: 'requirements', successorId: 'design' },
    { predecessorId: 'design', successorId: 'development' },
    { predecessorId: 'development', successorId: 'launch' },
  ]

  return {
    id: 'playground',
    name: 'Arktikum Gantt',
    start: new Date(start.getTime() - 2 * DAY),
    end: new Date(start.getTime() + 30 * DAY),
    tasks,
    dependencies,
  }
}
