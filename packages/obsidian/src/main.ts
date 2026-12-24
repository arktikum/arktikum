import type { GanttSettings } from '@arktikum/arktikum-core'

import { DEFAULT_SETTINGS } from '@arktikum/arktikum-core'
import { addIcon, Plugin, TFile, TFolder } from 'obsidian'

import { GANTT_BASES_VIEW_TYPE, GanttBasesView, getGanttBasesOptions } from './bases-view'
import { GANTT_FILE_VIEW_TYPE, GanttFileView, PROJECT_FILE_EXTENSION } from './file-view'
import { ARKTIKUM_ICON_ID, ARKTIKUM_ICON_SVG } from './icons.ts'
import { DEFAULT_COLUMNS } from './kanbanColumns.ts'
import { stringifyGanttFileMeta } from './persistence/project.ts'
import { GanttSettingTab } from './settings-tab'
import { ViewStateRepository } from './store/viewStateRepository.ts'

import '@arktikum/arktikum-core/styles.css'
import '@arktikum/components-react/styles.css'
import '@arktikum/gantt-react/styles.css'
import '@arktikum/kanban-react/styles.css'
import './styles.css'

export default class ArktikumPlugin extends Plugin {
  settings: GanttSettings = DEFAULT_SETTINGS
  readonly viewStateRepository = new ViewStateRepository(this.app)

  async onload(): Promise<void> {
    await this.loadSettings()

    this.syncTheme()

    addIcon(ARKTIKUM_ICON_ID, ARKTIKUM_ICON_SVG)

    this.addSettingTab(new GanttSettingTab(this.app, this))

    this.registerView(GANTT_FILE_VIEW_TYPE, (leaf) => new GanttFileView(leaf, this))
    this.registerExtensions([PROJECT_FILE_EXTENSION], GANTT_FILE_VIEW_TYPE)

    this.registerBasesView(GANTT_BASES_VIEW_TYPE, {
      name: 'Gantt',
      icon: 'gantt-chart',
      factory: (controller, containerEl) => new GanttBasesView(controller, containerEl, this),
      options: getGanttBasesOptions,
    })

    this.addCommand({
      id: 'create-gantt-project-file',
      name: 'Create project file',
      callback: () => {
        void this.createProjectFile()
      },
    })

    this.registerEvent(
      this.app.vault.on('rename', (file, oldPath) => this.viewStateRepository.handleRename(oldPath, file.path))
    )
    this.registerEvent(this.app.vault.on('delete', (file) => this.viewStateRepository.handleDelete(file.path)))

    this.registerEvent(
      this.app.workspace.on('file-menu', (menu, file) => {
        const folder = file instanceof TFolder ? file : file instanceof TFile ? file.parent : null
        if (!folder) {
          return
        }

        menu.addItem((item) => {
          item
            .setSection('action-primary')
            .setTitle('New project')
            .setIcon('gantt-chart')
            .onClick(() => {
              void this.createProjectFileIn(folder)
            })
        })
      })
    )
  }

  private syncTheme(): void {
    const root = document.documentElement

    const applyTheme = (): void => {
      const isDark =
        document.body.classList.contains('theme-dark') || document.documentElement.classList.contains('theme-dark')
      root.dataset.theme = isDark ? 'dark' : 'light'
    }

    applyTheme()

    const observer = new MutationObserver(applyTheme)
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] })
    this.register(() => observer.disconnect())
  }

  async loadSettings(): Promise<void> {
    const savedSettings = (await this.loadData()) as Partial<GanttSettings> | null
    this.settings = { ...DEFAULT_SETTINGS, ...savedSettings }
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings)
  }

  private async createProjectFile(): Promise<void> {
    const { vault, workspace } = this.app
    const activeFile = workspace.getActiveFile()
    const folder = activeFile?.parent ?? vault.getRoot()
    await this.createProjectFileIn(folder)
  }

  private async createProjectFileIn(folder: TFolder): Promise<void> {
    const { vault, workspace } = this.app
    const folderPath = folder.path === '/' || folder.path === '' ? '' : folder.path
    const baseName = folderPath === '' ? vault.getName() : folder.name

    let fileName = `${baseName}.${PROJECT_FILE_EXTENSION}`
    let path = joinPath(folderPath, fileName)
    let suffix = 2

    while (await vault.adapter.exists(path)) {
      fileName = `${baseName}-${suffix}.${PROJECT_FILE_EXTENSION}`
      path = joinPath(folderPath, fileName)
      suffix += 1
    }

    const file: TFile = await vault.create(
      path,
      stringifyGanttFileMeta({ folder: folderPath, columns: DEFAULT_COLUMNS })
    )
    await workspace.getLeaf('tab').openFile(file, { active: true, eState: { rename: 'all' } })
  }
}

function joinPath(folderPath: string, fileName: string): string {
  return folderPath === '' ? fileName : `${folderPath}/${fileName}`
}
