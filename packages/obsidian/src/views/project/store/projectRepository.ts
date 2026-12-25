import type { KanbanColumn } from '@arktikum/arktikum-core'

import { App, TFile } from 'obsidian'

import { updateGanttFileMeta } from '../persistence/project.ts'

export class ProjectRepository {
  constructor(private readonly _app: App) {}

  async setTaskOrder(file: TFile, order: string[]): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ order }))
  }

  async setKanbanOrder(file: TFile, kanbanOrder: string[]): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ kanbanOrder }))
  }

  async setColumns(file: TFile, columns: readonly KanbanColumn[]): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ columns }))
  }
}
