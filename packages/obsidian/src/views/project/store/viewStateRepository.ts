import type { App, TFile, WorkspaceLeaf } from 'obsidian'

import type { SavedViewState } from '../models/viewState.ts'

import { asRecord } from '../../../persistence/parse/primitives.ts'
import { parseViewState } from '../persistence/viewState.ts'

const STORAGE_KEY = 'arktikum-view-state'

export class ViewStateRepository {
  private readonly _tabStates = new WeakMap<WorkspaceLeaf, WeakMap<TFile, SavedViewState>>()

  constructor(private readonly _app: App) {}

  getState(leaf: WorkspaceLeaf, file: TFile): SavedViewState {
    const tabState = this._tabStates.get(leaf)?.get(file)
    if (tabState) {
      return tabState
    }

    const state = parseViewState(this.readStorage()[file.path])
    this.setTabState(leaf, file, state)
    return state
  }

  updateState(leaf: WorkspaceLeaf, file: TFile, changes: SavedViewState): void {
    const state = { ...this.getState(leaf, file), ...changes }
    this.setTabState(leaf, file, state)
    this.writeStorage({ ...this.readStorage(), [file.path]: state })
  }

  handleRename(oldPath: string, newPath: string): void {
    this.updatePaths(oldPath, (path) => newPath + path.slice(oldPath.length))
  }

  handleDelete(deletedPath: string): void {
    this.updatePaths(deletedPath, () => null)
  }

  private updatePaths(parentPath: string, getNewPath: (path: string) => string | null): void {
    const entries = Object.entries(this.readStorage())
    const isAffected = (path: string): boolean => path === parentPath || path.startsWith(`${parentPath}/`)
    if (!entries.some(([path]) => isAffected(path))) {
      return
    }

    const updated = entries.flatMap(([path, state]) => {
      const newPath = isAffected(path) ? getNewPath(path) : path
      return newPath === null ? [] : [[newPath, state] as const]
    })
    this.writeStorage(Object.fromEntries(updated))
  }

  private setTabState(leaf: WorkspaceLeaf, file: TFile, state: SavedViewState): void {
    const states = this._tabStates.get(leaf) ?? new WeakMap<TFile, SavedViewState>()
    states.set(file, state)
    this._tabStates.set(leaf, states)
  }

  private readStorage(): Record<string, unknown> {
    return asRecord(this._app.loadLocalStorage(STORAGE_KEY)) ?? {}
  }

  private writeStorage(states: Record<string, unknown>): void {
    this._app.saveLocalStorage(STORAGE_KEY, states)
  }
}
