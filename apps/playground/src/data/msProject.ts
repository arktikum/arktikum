import type { BoardModel, BoardTaskInput } from '@arktikum/arktikum-core/board'
import type { IDependencyInput } from '@arktikum/gantt-core'
import type { CategoryId, ITag } from '@arktikum/kanban-core'
import type { MsProject, MsProjectTask } from '@arktikum/ms-project-file'

import { BOARD_COLUMNS, DAY, TIMELINE_PADDING_DAYS } from './boardData.ts'

const MINUTES_PER_DAY = 24 * 60
const ASSIGNEE_COLORS = ['#6366f1', '#ec4899', '#06b6d4', '#84cc16', '#f97316', '#ef4444', '#8b5cf6', '#14b8a6']

/** Inactive tasks are left out, because they are cancelled. */
export function toBoardModel(project: MsProject, name: string): BoardModel {
  const activeTasks = project.tasks.filter(({ isActive }) => isActive)
  const parentUids = new Set(activeTasks.map(({ parentUid }) => parentUid))
  // Materials and costs can be assigned to a task too.
  const assignees = new Map(project.resources.filter(({ isWork }) => isWork).map(({ uid, name }) => [uid, name]))
  const tasks = activeTasks.map((task) => toBoardTask(task, parentUids.has(task.uid), assignees))

  return {
    name,
    columns: BOARD_COLUMNS,
    tags: toTags(assignees),
    tasks,
    dependencies: toDependencies(project, activeTasks),
    ...getTimelineRange(tasks),
  }
}

function toBoardTask(
  { uid, parentUid, name, type, start, finish, percentComplete, assignments }: MsProjectTask,
  hasChildren: boolean,
  assignees: ReadonlyMap<number, string>
): BoardTaskInput {
  const task = { id: uid, parentId: parentUid, name }
  if (type === 'summary' && hasChildren) {
    return { ...task, type }
  }

  const boardTask = {
    ...task,
    columnId: getColumnId(percentComplete),
    tags: assignments.flatMap(({ resourceUid }) => assignees.get(resourceUid) ?? []),
    undated: start === undefined && finish === undefined ? true : undefined,
  }
  const startDate = getDayStart(start ?? finish)
  if (type === 'milestone') {
    return { ...boardTask, type, startDate: getDayStart(finish ?? start) }
  }
  // A summary without children is a linked project. It is shown as a task, because it has no other dates.
  return { ...boardTask, type: 'task', startDate, endDate: getDayEnd(finish, startDate), progress: percentComplete }
}

function getColumnId(percentComplete: number): CategoryId {
  if (percentComplete === 0) {
    return 'todo'
  }
  return percentComplete === 100 ? 'done' : 'in-progress'
}

/** The board keeps dates in UTC. Tasks without dates are shown today. */
function getDayStart(date: string | undefined): Date {
  const time = date === undefined ? Date.now() : Date.parse(`${date}Z`)
  return new Date(Math.floor(time / DAY) * DAY)
}

/** The end is exclusive, so a task that finishes at 17:00 ends at the next midnight. */
function getDayEnd(finish: string | undefined, startDate: Date): Date {
  const end = finish === undefined ? 0 : Math.ceil(Date.parse(`${finish}Z`) / DAY) * DAY
  return new Date(Math.max(end, startDate.getTime() + DAY))
}

function toDependencies(
  { dependencies, minutesPerDay }: MsProject,
  tasks: readonly MsProjectTask[]
): IDependencyInput[] {
  const tasksByUid = new Map(tasks.map((task) => [task.uid, task]))
  return dependencies.flatMap(({ predecessorUid, successorUid, type, lag }) => {
    const predecessor = tasksByUid.get(predecessorUid)
    if (!predecessor || !tasksByUid.has(successorUid)) {
      return []
    }
    const minutes = lag.unit === 'percent' ? ((predecessor.durationMinutes ?? 0) * lag.value) / 100 : lag.value
    const lagDays = minutes / (lag.elapsed ? MINUTES_PER_DAY : minutesPerDay)
    return { predecessorId: predecessorUid, successorId: successorUid, type, lag: lagDays }
  })
}

function toTags(assignees: ReadonlyMap<number, string>): ITag[] {
  return [...new Set(assignees.values())].map((id, index) => ({
    id,
    color: ASSIGNEE_COLORS[index % ASSIGNEE_COLORS.length]!,
  }))
}

function getTimelineRange(tasks: readonly BoardTaskInput[]): Pick<BoardModel, 'end' | 'start'> {
  const times = tasks.flatMap(({ startDate, endDate }) =>
    [startDate, endDate].filter((date) => date instanceof Date).map((date) => date.getTime())
  )
  if (times.length === 0) {
    return {}
  }
  const padding = TIMELINE_PADDING_DAYS * DAY
  return {
    start: new Date(times.reduce((a, b) => Math.min(a, b)) - padding),
    end: new Date(times.reduce((a, b) => Math.max(a, b)) + padding),
  }
}
