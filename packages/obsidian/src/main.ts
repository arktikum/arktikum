import type { GanttSettings } from '@arktikum/arktikum-core'
import type { TimeScaleUnit } from '@arktikum/gantt-core'

import { DEFAULT_SETTINGS, TIME_SCALE_UNITS } from '@arktikum/arktikum-core'
import { addIcon, Plugin, TFile, TFolder } from 'obsidian'

import { GANTT_FILE_VIEW_TYPE, GanttFileView } from './file-view'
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

const UNIT_LETTERS: Record<TimeScaleUnit, string> = {
  hour: 'H',
  day: 'D',
  week: 'W',
  month: 'M',
  quarter: 'Q',
  year: 'Y',
}

export default class ArktikumGanttPlugin extends Plugin {
  settings: GanttSettings = DEFAULT_SETTINGS
  readonly viewStateRepository = new ViewStateRepository(this.app)

  async onload(): Promise<void> {
    await this.loadSettings()

    this.syncTheme()

    addIcon(ARKTIKUM_ICON_ID, ARKTIKUM_ICON_SVG)
    for (const unit of TIME_SCALE_UNITS) {
      addIcon(`gantt-scale-${unit}`, scaleIconSvg(UNIT_LETTERS[unit]))
    }

    this.addSettingTab(new GanttSettingTab(this.app, this))

    this.registerView(GANTT_FILE_VIEW_TYPE, (leaf) => new GanttFileView(leaf, this))
    this.registerExtensions(['gantt'], GANTT_FILE_VIEW_TYPE)

    this.addCommand({
      id: 'create-gantt-project-file',
      name: 'Create Gantt project file',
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
            .setTitle('New Gantt project')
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
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData())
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

    let fileName = `${baseName}.gantt`
    let path = joinPath(folderPath, fileName)
    let suffix = 2

    while (await vault.adapter.exists(path)) {
      fileName = `${baseName}-${suffix}.gantt`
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

function scaleIconSvg(letter: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none"><text x="12" y="12" dominant-baseline="central" text-anchor="middle" font-size="15" font-weight="700" fill="currentColor" stroke="none" font-family="-apple-system, Inter, sans-serif">${letter}</text></svg>`
}
