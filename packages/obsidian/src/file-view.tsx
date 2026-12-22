import type { GanttChartHandle } from '@arktikum/arktikum-core'
import type { BoardModel } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependency, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'
import type { App, WorkspaceLeaf } from 'obsidian'
import type { Root } from 'react-dom/client'

import { BoardApp, TIME_SCALE_UNITS } from '@arktikum/arktikum-core'
import { FileView, Menu, Notice, parseYaml, setIcon, stringifyYaml, TFile } from 'obsidian'
import { createRoot } from 'react-dom/client'

import type ArktikumGanttPlugin from './main'

import { buildBoardModel, parseGanttFileMeta, resolveProjectFolder } from './model'
import { syncDependency, syncDependencyRemoval, syncTaskDates } from './sync'

export const GANTT_FILE_VIEW_TYPE = 'arktikum-gantt-file-view'

const UNIT_LABELS: Record<TimeScaleUnit, string> = {
  hour: 'Hour',
  day: 'Day',
  week: 'Week',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
}

export class GanttFileView extends FileView {
  private root: Root | null = null
  private projectPath: string | null = null
  private initialZoom: number | undefined
  private initialUnit: TimeScaleUnit | undefined

  private chartHandle: GanttChartHandle | null = null
  private scaleActionEl: HTMLElement | null = null
  private actionsAdded = false

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: ArktikumGanttPlugin
  ) {
    super(leaf)
  }

  getViewType(): string {
    return GANTT_FILE_VIEW_TYPE
  }

  getDisplayText(): string {
    return this.file?.basename ?? 'Gantt project'
  }

  getIcon(): string {
    return 'gantt-chart'
  }

  canAcceptExtension(extension: string): boolean {
    return extension === 'gantt'
  }

  async onOpen(): Promise<void> {
    this.ensureToolbarActions()
    this.render()
  }

  async onLoadFile(file: TFile): Promise<void> {
    const content = await this.plugin.app.vault.cachedRead(file)
    const meta = parseGanttFileMeta(content)
    this.projectPath = resolveProjectFolder(file, meta)
    this.initialZoom = meta.zoom
    this.initialUnit = meta.unit
    this.updateScaleIcon()
    this.render()
  }

  async onUnloadFile(_file: TFile): Promise<void> {
    this.unmount()
  }

  async onClose(): Promise<void> {
    this.unmount()
  }

  private unmount(): void {
    this.root?.unmount()
    this.root = null
  }

  private readonly handleChartReady = (handle: GanttChartHandle | null): void => {
    this.chartHandle = handle
    this.updateScaleIcon()
  }

  private readonly handleTaskDragEnd = (taskId: TaskId, startDate: Date, endDate: Date): void => {
    void syncTaskDates(this.plugin.app, taskId, startDate, endDate)
  }

  private readonly handleConnectionCreated = (
    predecessorId: TaskId,
    successorId: TaskId,
    type: DependencyType
  ): void => {
    void syncDependency(this.plugin.app, predecessorId, successorId, type)
  }

  private readonly handleDependenciesRemoved = (dependencies: readonly IDependency[]): void => {
    for (const dependency of dependencies) {
      void syncDependencyRemoval(this.plugin.app, dependency.predecessorId, dependency.successorId)
    }
  }

  private readonly loadModel = (path: string): Promise<BoardModel> => {
    return buildBoardModel(this.plugin.app.vault, path)
  }

  private ensureToolbarActions(): void {
    if (this.actionsAdded) {
      return
    }
    this.actionsAdded = true

    // addAction prepends, so add in reverse of the desired left-to-right order.
    this.scaleActionEl = this.addAction('gantt-scale-day', 'Time scale', (evt) => this.openScaleMenu(evt))
    this.addAction('plus', 'Zoom in', () => this.zoomBy(1.25))
    this.addAction('minus', 'Zoom out', () => this.zoomBy(0.8))
    this.updateScaleIcon()
  }

  private zoomBy(factor: number): void {
    const current = this.chartHandle?.getZoom() ?? this.initialZoom ?? this.plugin.settings.defaultZoom
    const next = Math.max(5, Math.min(200, Math.round(current * factor)))
    this.chartHandle?.setZoom(next)
    void this.saveOption('zoom', next)
  }

  private openScaleMenu(evt: MouseEvent): void {
    const menu = new Menu()

    for (const unit of TIME_SCALE_UNITS) {
      menu.addItem((item) => {
        item
          .setTitle(UNIT_LABELS[unit])
          .setIcon(`gantt-scale-${unit}`)
          .onClick(() => {
            this.chartHandle?.setUnit(unit)
            void this.saveOption('unit', unit)
            this.updateScaleIcon()
          })
      })
    }

    menu.showAtMouseEvent(evt)
  }

  private updateScaleIcon(): void {
    const unit = this.chartHandle?.getUnit() ?? this.initialUnit ?? this.plugin.settings.defaultUnit
    if (this.scaleActionEl) {
      setIcon(this.scaleActionEl, `gantt-scale-${unit}`)
    }
  }

  private async saveOption(key: 'zoom' | 'unit', value: number | TimeScaleUnit): Promise<void> {
    const file = this.file
    if (!file) {
      return
    }

    try {
      await updateFileFrontmatter(this.plugin.app, file, (frontmatter) => {
        frontmatter[key] = value
      })
    } catch (error) {
      new Notice(`Gantt: failed to save ${key} — ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  private render(): void {
    this.unmount()

    const container = this.contentEl
    container.empty()
    container.addClass('gantt-file-view')

    this.root = createRoot(container)
    this.root.render(
      <BoardApp
        path={this.projectPath}
        settings={this.plugin.settings}
        loadModel={this.loadModel}
        onReady={this.handleChartReady}
        onTaskDragEnd={this.handleTaskDragEnd}
        onConnectionCreated={this.handleConnectionCreated}
        onDependenciesRemoved={this.handleDependenciesRemoved}
        unit={this.initialUnit}
        zoom={this.initialZoom}
      />
    )
  }
}

async function updateFileFrontmatter(
  app: App,
  file: TFile,
  mutate: (frontmatter: Record<string, unknown>) => void
): Promise<void> {
  if (file.extension === 'md') {
    await app.fileManager.processFrontMatter(file, mutate)
    return
  }

  const content = await app.vault.read(file)
  const { body, frontmatter, hasFrontmatter } = splitFrontmatter(content)
  const parsed = hasFrontmatter ? ((parseYaml(frontmatter) as Record<string, unknown> | null) ?? {}) : {}
  mutate(parsed)

  const yaml = stringifyYaml(parsed).trim()
  const next = `---\n${yaml}\n---\n${body}`
  await app.vault.modify(file, next)
}

function splitFrontmatter(content: string): { body: string; frontmatter: string; hasFrontmatter: boolean } {
  if (!/^---\r?\n/.test(content)) {
    return { body: content, frontmatter: '', hasFrontmatter: false }
  }

  const firstLineEnd = content.indexOf('\n')
  const closingStart = content.indexOf('\n---', 3)
  if (closingStart === -1) {
    return { body: content, frontmatter: '', hasFrontmatter: false }
  }

  const frontmatter = content.slice(firstLineEnd + 1, closingStart).trim()
  const closingEnd = content.indexOf('\n', closingStart + 1)
  const body = closingEnd === -1 ? '' : content.slice(closingEnd + 1)

  return { body, frontmatter, hasFrontmatter: true }
}
