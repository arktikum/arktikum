import type { KanbanColumn, TaskMove } from '@arktikum/arktikum-core'
import type { BoardModel, BoardTaskInput, BoardViewState } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependency, TaskId } from '@arktikum/gantt-core'
import type { CategoryId, ITaskCategory } from '@arktikum/kanban-core'
import type { WorkspaceLeaf } from 'obsidian'
import type { Root } from 'react-dom/client'

import { BoardApp } from '@arktikum/arktikum-core'
import { FileView, Notice, TFile } from 'obsidian'
import { createRoot } from 'react-dom/client'

import type ArktikumPlugin from '../../main'
import type { SavedViewState } from './models/viewState.ts'

import { confirm } from '../../components/confirmModal.ts'
import { DEFAULT_COLUMNS } from '../../domain/kanbanColumns.ts'
import { ARKTIKUM_ICON_ID } from '../../icons.ts'
import { TaskRepository } from '../../store/taskRepository.ts'
import { debounceByTask } from '../../utils/debounceByTask.ts'
import { openTask } from '../../utils/openTask.ts'
import { parseGanttFileMeta } from './persistence/project.ts'
import { buildBoardModel, resolveProjectFolder } from './project'
import { isSameSnapshot, type ProjectSnapshot, takeProjectSnapshot } from './projectSnapshot.ts'
import { ProjectRepository } from './store/projectRepository.ts'
import { toTaskOrder } from './taskOrder.ts'

export const GANTT_FILE_VIEW_TYPE = 'arktikum-gantt-file-view'
export const PROJECT_FILE_EXTENSION = 'project'

const SAVE_DELAY = 400

export class GanttFileView extends FileView {
  private readonly projectRepository: ProjectRepository
  private readonly taskRepository: TaskRepository

  private root: Root | null = null
  private projectPath: string | null = null
  private viewState: SavedViewState = {}
  private taskOrder: string[] = []
  private kanbanOrder: string[] = []
  private columns: readonly KanbanColumn[] = DEFAULT_COLUMNS
  private saving: Promise<unknown> = Promise.resolve()
  private isFocused = false
  private snapshot: ProjectSnapshot | null = null
  private readonly headerToolbarEl = createDiv({ cls: 'gantt-view-header-toolbar' })
  private toolbarContainer: HTMLElement | null = null

  constructor(
    leaf: WorkspaceLeaf,
    private readonly plugin: ArktikumPlugin
  ) {
    super(leaf)
    this.taskRepository = new TaskRepository(this.plugin.app, undefined, this.plugin.historyRepository.removedNotes)
    this.projectRepository = new ProjectRepository(this.plugin.app)
  }

  getViewType(): string {
    return GANTT_FILE_VIEW_TYPE
  }

  getDisplayText(): string {
    return this.file?.basename ?? 'Project'
  }

  getIcon(): string {
    return ARKTIKUM_ICON_ID
  }

  canAcceptExtension(extension: string): boolean {
    return extension === PROJECT_FILE_EXTENSION
  }

  async onOpen(): Promise<void> {
    this.registerFocusEvents()
    this.registerHeaderToolbar()
    this.render()
  }

  async onLoadFile(file: TFile): Promise<void> {
    const content = await this.plugin.app.vault.cachedRead(file)
    const meta = parseGanttFileMeta(content)
    this.projectPath = resolveProjectFolder(file, meta)
    this.snapshot = this.takeSnapshot()
    const savedState = this.plugin.viewStateRepository.getState(this.leaf, file)
    this.viewState = {
      ...savedState,
      zoom: savedState.zoom ?? meta.zoom,
      unit: savedState.unit ?? meta.unit,
    }
    this.taskOrder = meta.order ?? []
    this.kanbanOrder = meta.kanbanOrder ?? []
    this.columns = meta.columns ?? DEFAULT_COLUMNS
    this.render()
  }

  async onUnloadFile(_file: TFile): Promise<void> {
    this.unmount()
  }

  async onClose(): Promise<void> {
    this.unmount()
  }

  private unmount(): void {
    this.handleTaskDatesChangeDelayed.run()
    this.handleTaskProgressChangeDelayed.run()
    this.root?.unmount()
    this.root = null
  }

  private readonly handleStateChange = (changes: Partial<BoardViewState>): void => {
    this.viewState = { ...this.viewState, ...changes }
    if (this.file) {
      this.plugin.viewStateRepository.updateState(this.leaf, this.file, changes)
    }
  }

  private readonly handleTaskDatesChangeDelayed = debounceByTask(
    (taskId: TaskId, startDate: Date, endDate: Date) =>
      this.notifyOnError(this.taskRepository.setTaskDates(taskId, startDate, endDate), 'dates'),
    SAVE_DELAY
  )

  private readonly handleTaskProgressChangeDelayed = debounceByTask(
    (taskId: TaskId, progress: number) =>
      this.notifyOnError(this.taskRepository.setProgress(taskId, progress), 'progress'),
    SAVE_DELAY
  )

  private readonly handleConnectionCreated = (
    predecessorId: TaskId,
    successorId: TaskId,
    type: DependencyType,
    lag: number
  ): void => {
    this.notifyOnError(this.taskRepository.setDependency(predecessorId, successorId, type, lag), 'dependency')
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
      new Notice('Arktikum: tasks can only be reordered within their folder')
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

  private readonly getNewTaskId = (name: string): TaskId =>
    this.taskRepository.getNewTaskPath(this.projectPath ?? '', name)

  private readonly handleTaskAdded = (task: BoardTaskInput): void =>
    this.saveNote(() => this.taskRepository.addTask(task), 'task')

  private readonly confirmTaskRemoval = (name: string): Promise<boolean> =>
    confirm(this.plugin.app, {
      title: `Delete task "${name}"?`,
      message: 'Its note will be deleted too.',
      confirmText: 'Delete',
    })

  private readonly handleTaskRemoved = (taskId: TaskId): void =>
    this.saveNote(() => this.taskRepository.removeTask(taskId), 'deletion')

  /** Waits for the earlier changes, because they may be made in the same note. */
  private saveNote(save: () => Promise<void>, what: string): void {
    this.handleTaskDatesChangeDelayed.run()
    this.handleTaskProgressChangeDelayed.run()
    this.notifyOnError(this.saving.then(save), what)
  }

  private readonly handleTaskNavigation = (taskId: TaskId): void => openTask(this.plugin.app, taskId)

  private notifyOnError(save: Promise<void>, what: string): void {
    const handledSave = save.catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      new Notice(`Arktikum: failed to save ${what} — ${reason}`)
    })
    this.saving = Promise.all([this.saving, handledSave])
  }

  private registerFocusEvents(): void {
    const { workspace } = this.plugin.app
    const { win } = this.containerEl
    const updateFocus = (): void => this.setFocused(workspace.getActiveViewOfType(GanttFileView) === this)

    updateFocus()
    this.registerEvent(workspace.on('active-leaf-change', updateFocus))
    this.registerDomEvent(win, 'focus', updateFocus)
    this.registerDomEvent(win, 'blur', () => this.setFocused(false))
  }

  /** Obsidian hides the header in the sidebars and when the tab title bar is turned off in its settings. */
  private registerHeaderToolbar(): void {
    const actionsEl = this.containerEl.querySelector('.view-header > .view-actions')
    const headerEl = actionsEl?.parentElement
    if (!headerEl) {
      return
    }

    headerEl.insertBefore(this.headerToolbarEl, actionsEl)

    const updateToolbarContainer = (): void => {
      const container = getComputedStyle(headerEl).display === 'none' ? null : this.headerToolbarEl
      if (container !== this.toolbarContainer) {
        this.toolbarContainer = container
        this.renderBoard()
      }
    }

    updateToolbarContainer()
    // Showing or hiding the header changes the height of the content.
    const observer = new ResizeObserver(updateToolbarContainer)
    observer.observe(this.contentEl)
    this.register(() => observer.disconnect())
  }

  private setFocused(isFocused: boolean): void {
    if (isFocused !== this.isFocused) {
      this.isFocused = isFocused
      void (isFocused ? this.reloadIfChanged() : this.rememberSnapshot())
    }
  }

  /** The board is edited only while it has focus, so its own changes are never taken for changes made elsewhere. */
  private async rememberSnapshot(): Promise<void> {
    this.handleTaskDatesChangeDelayed.run()
    this.handleTaskProgressChangeDelayed.run()
    await this.saving
    this.snapshot = this.takeSnapshot()
  }

  private async reloadIfChanged(): Promise<void> {
    await this.saving
    const snapshot = this.takeSnapshot()
    if (this.file && this.snapshot && snapshot && !isSameSnapshot(snapshot, this.snapshot)) {
      await this.onLoadFile(this.file)
    }
  }

  private takeSnapshot(): ProjectSnapshot | null {
    const { file, projectPath } = this
    return file && projectPath !== null ? takeProjectSnapshot(this.plugin.app.vault, file, projectPath) : null
  }

  private readonly loadModel = async (path: string): Promise<BoardModel> => {
    const { file, columns: savedColumns } = this
    const { model, columns } = await buildBoardModel(
      this.plugin.app,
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

  private render(): void {
    this.unmount()

    const container = this.contentEl
    container.empty()
    container.addClass('gantt-file-view')

    this.root = createRoot(container)
    this.renderBoard()
  }

  private renderBoard(): void {
    this.root?.render(
      <BoardApp
        path={this.projectPath}
        settings={this.plugin.settings}
        loadModel={this.loadModel}
        onTaskDatesChange={this.handleTaskDatesChangeDelayed}
        onTaskProgressChange={this.handleTaskProgressChangeDelayed}
        onConnectionCreated={this.handleConnectionCreated}
        onDependenciesRemoved={this.handleDependenciesRemoved}
        onTaskMoved={this.handleTaskMoved}
        onTaskColumnChanged={this.handleTaskColumnChanged}
        onKanbanOrderChanged={this.handleKanbanOrderChanged}
        onTaskNavigation={this.handleTaskNavigation}
        onColumnRemove={this.handleColumnRemove}
        getNewTaskId={this.getNewTaskId}
        onTaskAdded={this.handleTaskAdded}
        confirmTaskRemoval={this.confirmTaskRemoval}
        onTaskRemoved={this.handleTaskRemoved}
        toolbarContainer={this.toolbarContainer}
        initialState={this.viewState}
        history={this.file ? this.plugin.historyRepository.getHistory(this.leaf, this.file) : undefined}
        onStateChange={this.handleStateChange}
      />
    )
  }
}
