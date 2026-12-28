import type { BoardHistory } from '@arktikum/arktikum-core/board'
import type { TFile, WorkspaceLeaf } from 'obsidian'

import { createBoardHistory } from '@arktikum/arktikum-core/board'

/** Keeps the undo history of every tab, so it is still there after opening a note and going back. */
export class HistoryRepository {
  /** Content of the notes removed on a board, by path. Undo brings them back. */
  readonly removedNotes = new Map<string, string>()

  private readonly _histories = new WeakMap<WorkspaceLeaf, WeakMap<TFile, BoardHistory>>()

  getHistory(leaf: WorkspaceLeaf, file: TFile): BoardHistory {
    const tabHistories = this._histories.get(leaf) ?? new WeakMap<TFile, BoardHistory>()
    const history = tabHistories.get(file) ?? createBoardHistory()
    this._histories.set(leaf, tabHistories.set(file, history))
    return history
  }
}
