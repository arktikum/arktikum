import type { ITaskCategory } from '@arktikum/kanban-core'

import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'

export const TASK_CATEGORIES: ITaskCategory[] = [
  { id: 'todo', title: 'To Do', color: '#8b8b8b' },
  { id: 'in-progress', title: 'In Progress', color: '#8b5cf6' },
  { id: 'done', title: 'Done', color: '#10b981' },
  { id: UNASSIGNED_CATEGORY_ID, title: 'Unassigned', color: '#64748b' },
]
