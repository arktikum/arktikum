import type { TaskMeta } from '@arktikum/arktikum-core'
import type { BoardModel } from '@arktikum/arktikum-core/board'
import type { App, BasesEntryGroup, TFile } from 'obsidian'

import { parseDate } from '@arktikum/arktikum-core'

import type { ProjectItem } from '../../models/projectItem.ts'
import type { TaskProperties } from '../../models/task.ts'

import { createBoardModel, getCategories } from '../../domain/createBoardModel.ts'
import { addMissingColumns, DEFAULT_COLUMNS, toBoardColumns } from '../../domain/kanbanColumns.ts'
import { formatDuration } from '../../persistence/parse/duration.ts'
import { parseTaskMetaFromRecord } from '../../persistence/task.ts'
import { deepEqual } from '../../utils/deepEqual.ts'

/**
 * Builds the board model for the results of a base. Every group becomes a summary task.
 *
 * A base can contain any notes, not only tasks, so notes without dates are left out.
 */
export function buildBasesModel(
  app: App,
  name: string,
  groups: readonly BasesEntryGroup[],
  properties: TaskProperties
): BoardModel {
  const items = groups.flatMap((group): ProjectItem[] => {
    const groupName = String(group.key)
    const parentId = group.hasKey() ? `group:${groupName}` : null
    const notes = group.entries
      .filter(({ file }) => file.extension === 'md')
      .map(({ file }) => ({ type: 'note' as const, file, meta: readTaskMeta(app, file, properties), parentId }))
      .filter(({ meta }) => meta.start !== undefined || meta.end !== undefined)

    if (parentId === null || notes.length === 0) {
      return notes
    }
    return [{ type: 'group', id: parentId, name: groupName, parentId: null }, ...notes]
  })
  const columns = addMissingColumns(DEFAULT_COLUMNS, getCategories(items))
  return createBoardModel(app, name, items, toBoardColumns(columns))
}

export function hasSameTasks(a: BoardModel, b: BoardModel): boolean {
  return deepEqual(toComparable(a), toComparable(b))
}

/** The board and the notes keep dependencies in a different order, and only the board stores the end of a milestone. */
function toComparable({ tasks, dependencies = [] }: BoardModel): unknown {
  return {
    tasks: tasks.map((task) => (task.type === 'milestone' ? { ...task, endDate: undefined } : task)),
    dependencies: Object.fromEntries(
      dependencies.map(({ predecessorId, successorId, type, lag = 0 }) => [
        `${predecessorId}\n${successorId}`,
        { type, lag: formatDuration(lag) },
      ])
    ),
  }
}

function readTaskMeta(app: App, file: TFile, properties: TaskProperties): TaskMeta {
  const meta = parseTaskMetaFromRecord(app.metadataCache.getFileCache(file)?.frontmatter ?? {}, properties)
  return { ...meta, start: keepValidDate(meta.start), end: keepValidDate(meta.end) }
}

/** One unreadable date must not break the whole chart. */
function keepValidDate(value: string | undefined): string | undefined {
  try {
    return value !== undefined && parseDate(value) ? value : undefined
  } catch {
    return undefined
  }
}
