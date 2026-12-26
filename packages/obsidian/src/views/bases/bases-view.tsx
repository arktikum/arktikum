import type { BoardHistory, BoardModel, BoardViewState } from '@arktikum/arktikum-core/board'
import type { DependencyType, IDependency, TaskId } from '@arktikum/gantt-core'
import type { CategoryId } from '@arktikum/kanban-core'
import type { QueryController } from 'obsidian'
import type { Root } from 'react-dom/client'

import { Board, createBoardHistory } from '@arktikum/arktikum-core/board'
import { BasesView, debounce, FileView, Notice, parsePropertyId } from 'obsidian'
import { createRoot } from 'react-dom/client'

import type ArktikumPlugin from '../../main'

import { DEFAULT_TASK_PROPERTIES, type TaskProperties, type TaskPropertyKey } from '../../models/task.ts'
import { TaskRepository } from '../../store/taskRepository.ts'
import { debounceByTask } from '../../utils/debounceByTask.ts'
import { openTask } from '../../utils/openTask.ts'
import { buildBasesModel, hasSameTasks } from './basesModel.ts'

export const GANTT_BASES_VIEW_TYPE = 'arktikum-gantt'
export const END_IS_LAST_DAY_OPTION = 'endIsLastDay'

/** Long enough for the changes made on the board to reach the notes. */
const REFRESH_DELAY = 1000
const SAVE_DELAY = 400

export class GanttBasesView extends BasesView {
  readonly type = GANTT_BASES_VIEW_TYPE

  private readonly root: Root
  private taskRepository: TaskRepository
  private history: BoardHistory | null = null
  private viewState: Partial<BoardViewState> = {}
  private shownModel: BoardModel | null = null
  private boardKey = 0
  private readonly refreshDelayed = debounce(() => this.refresh(), REFRESH_DELAY, true)

  constructor(
    controller: QueryController,
    private readonly containerEl: HTMLElement,
    private readonly plugin: ArktikumPlugin
  ) {
    super(controller)
    this.taskRepository = new TaskRepository(this.plugin.app)
    this.root = createRoot(containerEl.createDiv({ cls: 'gantt-file-view gantt-bases-view' }))
  }

  /** Also called after the view's own saves. */
  onDataUpdated(): void {
    if (this.shownModel) {
      this.refreshDelayed()
    } else {
      this.refresh()
    }
  }

  onunload(): void {
    this.refreshDelayed.cancel()
    this.handleTaskDatesChangeDelayed.run()
    this.handleTaskProgressChangeDelayed.run()
    this.root.unmount()
  }

  private refresh(): void {
    const properties = this.getProperties()
    this.taskRepository = new TaskRepository(this.plugin.app, properties)

    const model = buildBasesModel(this.plugin.app, this.config.name, this.data.groupedData, properties)
    if (!this.shownModel || !hasSameTasks(model, this.shownModel)) {
      this.shownModel = model
      this.boardKey += 1
      this.render(model)
    }
  }

  /** A base embedded in a note has its own history, because a note can have several of them. */
  private getHistory(): BoardHistory {
    const { historyRepository, app } = this.plugin
    const leaf = app.workspace.getLeavesOfType('bases').find(({ view }) => view.containerEl.contains(this.containerEl))
    return leaf?.view instanceof FileView && leaf.view.file
      ? historyRepository.getHistory(leaf, leaf.view.file)
      : createBoardHistory()
  }

  private getProperties(): TaskProperties {
    return {
      start: this.getPropertyName('start'),
      end: this.getPropertyName('end'),
      depends: this.getPropertyName('depends'),
      endIsLastDay: this.config.get(END_IS_LAST_DAY_OPTION) !== false,
    }
  }

  private getPropertyName(key: TaskPropertyKey): string {
    const propertyId = this.config.getAsPropertyId(key)
    return propertyId ? parsePropertyId(propertyId).name : DEFAULT_TASK_PROPERTIES[key]
  }

  private notifyOnError(save: Promise<void>, what: string): void {
    save.catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      new Notice(`Arktikum: failed to save ${what} — ${reason}`)
    })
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
    for (const { predecessorId, successorId } of dependencies) {
      this.notifyOnError(this.taskRepository.removeDependency(predecessorId, successorId), 'dependency removal')
    }
  }

  private readonly handleTaskColumnChanged = (taskId: TaskId, columnId: CategoryId): void => {
    this.notifyOnError(this.taskRepository.setCategory(taskId, columnId), 'category')
  }

  private readonly handleTaskNavigation = (taskId: TaskId): void => openTask(this.plugin.app, taskId)

  private readonly handleModelChange = (model: BoardModel): void => {
    this.shownModel = model
    // The notes don't have this change yet. Saving it calls `onDataUpdated` again.
    this.refreshDelayed.cancel()
  }

  private readonly handleStateChange = (changes: Partial<BoardViewState>): void => {
    this.viewState = { ...this.viewState, ...changes }
  }

  private readonly handleTaskMoved = (): boolean => {
    new Notice('Arktikum: the order of tasks comes from the sorting of the base')
    return false
  }

  private render(model: BoardModel): void {
    if (model.tasks.length === 0) {
      this.root.render(
        <div className="gantt-view-empty">
          No notes with dates. Add dates to your notes or choose other date properties in the view options.
        </div>
      )
      return
    }

    this.history ??= this.getHistory()
    this.root.render(
      <Board
        key={this.boardKey}
        ganttOnly
        model={model}
        settings={this.plugin.settings}
        initialState={this.viewState}
        history={this.history}
        onStateChange={this.handleStateChange}
        onModelChange={this.handleModelChange}
        onTaskDatesChange={this.handleTaskDatesChangeDelayed}
        onTaskProgressChange={this.handleTaskProgressChangeDelayed}
        onConnectionCreated={this.handleConnectionCreated}
        onDependenciesRemoved={this.handleDependenciesRemoved}
        onTaskColumnChanged={this.handleTaskColumnChanged}
        onTaskMoved={this.handleTaskMoved}
        onTaskNavigation={this.handleTaskNavigation}
      />
    )
  }
}
