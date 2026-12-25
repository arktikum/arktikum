import type { GanttController, IWritableHistory as IGanttHistory } from '@arktikum/gantt-core'
import type { IWritableHistory as IKanbanHistory, KanbanController } from '@arktikum/kanban-core'

import { createHistory as createGanttHistory } from '@arktikum/gantt-core'
import { createHistory as createKanbanHistory } from '@arktikum/kanban-core'

/** Undo histories of the views. They don't depend on a board, so a new one can continue them. */
export interface BoardHistory {
  readonly gantt: IGanttHistory<GanttController>
  readonly kanban: IKanbanHistory<KanbanController>
}

export function createBoardHistory(): BoardHistory {
  return { gantt: createGanttHistory(), kanban: createKanbanHistory() }
}
