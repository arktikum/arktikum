import type { TimeScaleUnit } from '@arktikum/gantt-core'

import { App, TFile } from 'obsidian'

import { updateGanttFileMeta } from '../persistence/project.ts'

export class ProjectRepository {
  constructor(private readonly _app: App) {}

  async setZoom(file: TFile, zoom: number): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ zoom }))
  }

  async setUnit(file: TFile, unit: TimeScaleUnit): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ unit }))
  }

  async setTaskOrder(file: TFile, order: string[]): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ order }))
  }

  async setKanbanOrder(file: TFile, kanbanOrder: string[]): Promise<void> {
    await updateGanttFileMeta(this._app, file, () => ({ kanbanOrder }))
  }
}
