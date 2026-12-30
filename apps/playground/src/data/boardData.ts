import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { IDependencyInput } from '@arktikum/gantt-core'
import type { CategoryId, ITag, ITaskCategory } from '@arktikum/kanban-core'

import { UNASSIGNED_CATEGORY_ID } from '@arktikum/kanban-core'

export const DAY = 24 * 60 * 60 * 1000
const WORKDAYS_PER_WEEK = 5
const WEEKS_BEFORE_TODAY = 3
export const TIMELINE_PADDING_DAYS = 14

export const BOARD_COLUMNS: ITaskCategory[] = [
  { id: 'todo', title: 'To Do', color: '#8b8b8b' },
  { id: 'in-progress', title: 'In Progress', color: '#8b5cf6' },
  { id: 'done', title: 'Done', color: '#10b981' },
  { id: UNASSIGNED_CATEGORY_ID, title: 'Unassigned', color: '#64748b' },
]

/** The same colors as in the Obsidian plugin. */
const BOARD_TAGS: ITag[] = [
  { id: 'design', color: '#ec4899' },
  { id: 'payments', color: '#06b6d4' },
  { id: 'security', color: '#84cc16' },
  { id: 'urgent', color: '#f97316' },
  { id: 'bug', color: '#ef4444' },
]

interface MockTask {
  id: string
  name: string
  columnId: CategoryId
  tags?: string[]
  /** Working days since the project start. The current week is always days 15-19. */
  start: number
  /** Length in working days. A task without it is a milestone. */
  days?: number
  progress?: number
  /** Only tasks of the same phase, so the arrows stay short and don't cross other phases. */
  after?: string[]
}

interface MockPhase {
  id: string
  name: string
  tasks: MockTask[]
}

const PHASES: MockPhase[] = [
  {
    id: 'discovery',
    name: 'Discovery',
    tasks: [
      { id: 'interviews', name: 'Interview customers', columnId: 'done', start: 0, days: 4 },
      { id: 'competitors', name: 'Research competitors', columnId: 'done', start: 0, days: 3 },
      {
        id: 'scope',
        name: 'Agree on scope and success metrics',
        columnId: 'done',
        start: 4,
        days: 2,
        after: ['interviews', 'competitors'],
      },
      { id: 'scope-approved', name: 'Scope approved', columnId: 'done', start: 6, after: ['scope'] },
    ],
  },
  {
    id: 'design',
    name: 'Design',
    tasks: [
      { id: 'wireframes', name: 'Create wireframes', columnId: 'done', tags: ['design'], start: 6, days: 3 },
      {
        id: 'screens',
        name: 'Design dashboard and billing screens',
        columnId: 'done',
        tags: ['design', 'payments'],
        start: 9,
        days: 5,
        after: ['wireframes'],
      },
      {
        id: 'accessibility',
        name: 'Review contrast and keyboard navigation',
        columnId: 'in-progress',
        tags: ['design'],
        start: 14,
        days: 5,
        progress: 50,
        after: ['screens'],
      },
    ],
  },
  {
    id: 'backend',
    name: 'Backend',
    tasks: [
      { id: 'schema', name: 'Design database schema', columnId: 'done', start: 6, days: 3 },
      {
        id: 'sso',
        name: 'Add single sign-on with Google and Microsoft',
        columnId: 'done',
        tags: ['security'],
        start: 9,
        days: 6,
        after: ['schema'],
      },
      {
        id: 'payments-api',
        name: 'Build invoices and payments API',
        columnId: 'in-progress',
        tags: ['payments'],
        start: 12,
        days: 9,
        progress: 65,
        after: ['schema'],
      },
      {
        id: 'notifications',
        name: 'Send email notifications',
        columnId: 'todo',
        start: 21,
        days: 4,
        after: ['payments-api'],
      },
      {
        id: 'migration',
        name: 'Migrate existing customer accounts without downtime or password resets',
        columnId: 'todo',
        tags: ['urgent'],
        start: 21,
        days: 6,
        after: ['sso'],
      },
    ],
  },
  {
    id: 'frontend',
    name: 'Frontend',
    tasks: [
      { id: 'ci', name: 'Set up CI pipeline', columnId: 'done', start: 9, days: 3 },
      {
        id: 'login',
        name: 'Build login and password reset',
        columnId: 'in-progress',
        tags: ['security', 'urgent'],
        start: 15,
        days: 5,
        progress: 40,
        after: ['ci'],
      },
      {
        id: 'dashboard',
        name: 'Build dashboard with usage charts',
        columnId: 'in-progress',
        start: 14,
        days: 9,
        progress: 25,
      },
      { id: 'settings', name: 'Build team settings', columnId: 'todo', start: 23, days: 5, after: ['dashboard'] },
      { id: 'billing-pages', name: 'Build billing pages', columnId: 'todo', tags: ['payments'], start: 21, days: 6 },
      { id: 'beta-ready', name: 'Beta ready', columnId: 'todo', start: 28, after: ['settings', 'billing-pages'] },
    ],
  },
  {
    id: 'testing',
    name: 'Testing',
    tasks: [
      {
        id: 'e2e-tests',
        name: 'Write end-to-end tests for login and payments',
        columnId: 'todo',
        tags: ['security', 'payments'],
        start: 22,
        days: 5,
      },
      { id: 'load-tests', name: 'Run load tests', columnId: 'todo', start: 27, days: 3 },
      { id: 'beta', name: 'Run beta with 20 customers', columnId: 'todo', start: 28, days: 7 },
      {
        id: 'beta-fixes',
        name: 'Fix issues found in beta',
        columnId: 'todo',
        tags: ['bug'],
        start: 35,
        days: 4,
        after: ['beta'],
      },
    ],
  },
  {
    id: 'launch',
    name: 'Launch',
    tasks: [
      { id: 'help-center', name: 'Write help center articles', columnId: UNASSIGNED_CATEGORY_ID, start: 28, days: 5 },
      {
        id: 'support-training',
        name: 'Train the support team',
        columnId: UNASSIGNED_CATEGORY_ID,
        start: 33,
        days: 2,
        after: ['help-center'],
      },
      {
        id: 'announcement',
        name: 'Prepare announcement email and blog post',
        columnId: UNASSIGNED_CATEGORY_ID,
        start: 34,
        days: 4,
      },
      {
        id: 'public-launch',
        name: 'Public launch',
        columnId: 'todo',
        start: 39,
        after: ['support-training', 'announcement'],
      },
    ],
  },
]

/** A customer portal project that is always in progress: its dates are relative to the current week. */
export function generateBoardData(today = new Date()): BoardModel {
  const projectStart = getProjectStart(today)
  const mockTasks = PHASES.flatMap((phase) => phase.tasks)
  const lastDay = Math.max(...mockTasks.map(({ start, days = 0 }) => start + days))

  return {
    name: 'Customer portal',
    columns: BOARD_COLUMNS,
    tags: BOARD_TAGS,
    tasks: PHASES.flatMap((phase) => toBoardTasks(phase, projectStart)),
    dependencies: mockTasks.flatMap(toDependencies),
    start: new Date(projectStart.getTime() - TIMELINE_PADDING_DAYS * DAY),
    end: new Date(addWorkdays(projectStart, lastDay).getTime() + TIMELINE_PADDING_DAYS * DAY),
  }
}

function toBoardTasks({ id: parentId, name, tasks }: MockPhase, projectStart: Date): BoardTaskInput[] {
  return [
    { id: parentId, name, type: 'summary' },
    ...tasks.map(({ id, name, columnId, tags, start, days, progress }): BoardTaskInput => {
      const task = { id, name, parentId, columnId, tags, startDate: addWorkdays(projectStart, start) }
      if (days === undefined) {
        return { ...task, type: 'milestone' }
      }
      return {
        ...task,
        // The end is exclusive. Counting from the last working day keeps it from moving over the weekend.
        endDate: new Date(addWorkdays(projectStart, start + days - 1).getTime() + DAY),
        progress: progress ?? (columnId === 'done' ? 100 : 0),
      }
    }),
  ]
}

function toDependencies({ id, after = [] }: MockTask): IDependencyInput[] {
  return after.map((predecessorId) => ({ predecessorId, successorId: id }))
}

/** Monday, a few weeks before the current one. The chart works with UTC dates. */
function getProjectStart(today: Date): Date {
  const daysSinceMonday = (today.getDay() + 6) % 7
  const day = today.getDate() - daysSinceMonday - WEEKS_BEFORE_TODAY * 7
  return new Date(Date.UTC(today.getFullYear(), today.getMonth(), day))
}

/** Expects `monday` to be a Monday. */
function addWorkdays(monday: Date, workdays: number): Date {
  const weeks = Math.floor(workdays / WORKDAYS_PER_WEEK)
  return new Date(monday.getTime() + (weeks * 7 + (workdays % WORKDAYS_PER_WEEK)) * DAY)
}
