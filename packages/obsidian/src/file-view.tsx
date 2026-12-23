import type { GanttChartHandle, KanbanColumn, TaskMove } from '@arktikum/arktikum-core'
import type { BoardModel, BoardViewState } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependency, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'
import type { CategoryId, ITaskCategory } from '@arktikum/kanban-core'
import type { WorkspaceLeaf } from 'obsidian'
import type { Root } from 'react-dom/client'

import { BoardApp, TIME_SCALE_UNITS } from '@arktikum/arktikum-core'
import { FileView, Menu, Notice, setIcon, TFile } from 'obsidian'
import { createRoot } from 'react-dom/client'

import type ArktikumGanttPlugin from './main'
import type { SavedViewState } from './persistence/viewState.ts'

import { confirm } from './confirmModal.ts'
import { DEFAULT_COLUMNS } from './kanbanColumns.ts'
import { buildBoardModel, resolveProjectFolder } from './model'
import { parseGanttFileMeta } from './persistence/project.ts'
import { ProjectRepository } from './store/projectRepository.ts'
import { TaskRepository } from './store/taskRepository.ts'
import { toTaskOrder } from './taskOrder.ts'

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
  private readonly projectRepository: ProjectRepository
  private readonly taskRepository: TaskRepository

  private root: Root | null = null
  private projectPath: string | null = null
  private viewState: SavedViewState = {}
  private taskOrder: string[] = []
  private kanbanOrder: string[] = []
  private columns: readonly KanbanColumn[] = DEFAULT_COLUMNS

  private chartHandle: GanttChartHandle | null = null
  private scaleActionEl: HTMLElement | null = null
  private actionsAdded = false

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: ArktikumGanttPlugin
  ) {
    super(leaf)
    this.taskRepository = new TaskRepository(this.plugin.app)
    this.projectRepository = new ProjectRepository(this.plugin.app)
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
    const savedState = this.plugin.viewStateRepository.getState(this.leaf, file)
    this.viewState = {
      ...savedState,
      zoom: savedState.zoom ?? meta.zoom,
      unit: savedState.unit ?? meta.unit,
    }
    this.taskOrder = meta.order ?? []
    this.kanbanOrder = meta.kanbanOrder ?? []
    this.columns = meta.columns ?? DEFAULT_COLUMNS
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

  private readonly handleStateChange = (changes: Partial<BoardViewState>): void => {
    this.viewState = { ...this.viewState, ...changes }
    if (this.file) {
      this.plugin.viewStateRepository.updateState(this.leaf, this.file, changes)
    }
    this.updateScaleIcon()
  }

  private readonly handleTaskDragEnd = (taskId: TaskId, startDate: Date, endDate: Date): void => {
    this.notifyOnError(this.taskRepository.setTaskDates(taskId, startDate, endDate), 'dates')
  }

  private readonly handleConnectionCreated = (
    predecessorId: TaskId,
    successorId: TaskId,
    type: DependencyType
  ): void => {
    this.notifyOnError(this.taskRepository.setDependency(predecessorId, successorId, type), 'dependency')
  }

  private readonly handleDependenciesRemoved = (dependencies: readonly IDependency[]): void => {
    for (const dependency of dependencies) {
      this.notifyOnError(
        this.taskRepository.removeDependency(dependency.predecessorId, dependency.successorId),
        'dependency removal'
      )
    }
  }

  private readonly handleTaskMoved = ({ parentChanged, positions }: TaskMove): boolean => {
    if (parentChanged) {
      new Notice('Gantt: tasks can only be reordered within their folder')
      return false
    }

    if (this.file) {
      const paths = positions.map((position) => String(position.id))
      this.taskOrder = toTaskOrder(paths, this.projectPath ?? '')
      this.notifyOnError(this.projectRepository.setTaskOrder(this.file, this.taskOrder), 'task order')
    }
    return true
  }

  private readonly handleTaskColumnChanged = (taskId: TaskId, columnId: CategoryId): void => {
    this.notifyOnError(this.taskRepository.setCategory(taskId, columnId), 'category')
  }

  private readonly handleKanbanOrderChanged = (order: readonly TaskId[]): void => {
    if (this.file) {
      this.kanbanOrder = toTaskOrder(order.map(String), this.projectPath ?? '')
      this.notifyOnError(this.projectRepository.setKanbanOrder(this.file, this.kanbanOrder), 'Kanban order')
    }
  }

  private readonly handleColumnRemove = async (column: ITaskCategory, taskCount: number): Promise<boolean> => {
    const { file } = this
    if (!file) {
      return false
    }

    // Removing the column also removes the category from the notes of its tasks.
    if (taskCount > 0) {
      const isConfirmed = await confirm(this.plugin.app, {
        title: `Remove column "${column.title}"?`,
        message: `Tasks that will become unassigned: ${taskCount}. Their notes will be updated.`,
        confirmText: 'Remove',
      })
      if (!isConfirmed || file !== this.file) {
        return false
      }
    }

    this.columns = this.columns.filter(({ id }) => id !== column.id)
    this.notifyOnError(this.projectRepository.setColumns(file, this.columns), 'Kanban columns')
    return true
  }

  private readonly handleTaskNavigation = (taskId: TaskId): void => {
    const { vault, workspace } = this.plugin.app
    const file = vault.getAbstractFileByPath(String(taskId))
    if (!(file instanceof TFile)) {
      new Notice('Gantt: task file not found')
      return
    }

    workspace
      .getLeaf(false)
      .openFile(file)
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error.message : String(error)
        new Notice(`Gantt: failed to open task — ${reason}`)
      })
  }

  private notifyOnError(save: Promise<void>, what: string): void {
    save.catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      new Notice(`Gantt: failed to save ${what} — ${reason}`)
    })
  }

  private readonly loadModel = async (path: string): Promise<BoardModel> => {
    const { file, columns: savedColumns } = this
    const { model, columns } = await buildBoardModel(
      this.plugin.app.vault,
      path,
      this.taskOrder,
      this.kanbanOrder,
      savedColumns
    )

    // Another project may have been opened while the tasks were loading.
    if (file && file === this.file && columns !== savedColumns) {
      this.columns = columns
      this.notifyOnError(this.projectRepository.setColumns(file, columns), 'Kanban columns')
    }
    return model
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
    if (this.chartHandle) {
      const next = Math.max(5, Math.min(200, Math.round(this.chartHandle.getZoom() * factor)))
      this.chartHandle.setZoom(next)
    }
  }

  private openScaleMenu(evt: MouseEvent): void {
    const menu = new Menu()

    for (const unit of TIME_SCALE_UNITS) {
      menu.addItem((item) => {
        item
          .setTitle(UNIT_LABELS[unit])
          .setIcon(`gantt-scale-${unit}`)
          .onClick(() => this.chartHandle?.setUnit(unit))
      })
    }

    menu.showAtMouseEvent(evt)
  }

  private updateScaleIcon(): void {
    const unit = this.chartHandle?.getUnit() ?? this.viewState.unit ?? this.plugin.settings.defaultUnit
    if (this.scaleActionEl) {
      setIcon(this.scaleActionEl, `gantt-scale-${unit}`)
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
        onTaskMoved={this.handleTaskMoved}
        onTaskColumnChanged={this.handleTaskColumnChanged}
        onKanbanOrderChanged={this.handleKanbanOrderChanged}
        onTaskNavigation={this.handleTaskNavigation}
        onColumnRemove={this.handleColumnRemove}
        initialState={this.viewState}
        onStateChange={this.handleStateChange}
      />
    )
  }
}
