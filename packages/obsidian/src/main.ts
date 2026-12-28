import type { GanttSettings } from '@arktikum/arktikum-core'

import { DEFAULT_SETTINGS } from '@arktikum/arktikum-core'
import { Plugin } from 'obsidian'

import { GanttSettingTab } from './settings-tab'
import { HistoryRepository } from './store/historyRepository.ts'
import * as basesContribution from './views/bases/bases.contribution.ts'
import * as projectContribution from './views/project/project.contribution.ts'
import { ViewStateRepository } from './views/project/store/viewStateRepository.ts'

import '@arktikum/arktikum-core/styles.css'
import '@arktikum/calendar-react/styles.css'
import '@arktikum/components-react/styles.css'
import '@arktikum/gantt-react/styles.css'
import '@arktikum/kanban-react/styles.css'
import './styles.css'

export default class ArktikumPlugin extends Plugin {
  settings: GanttSettings = DEFAULT_SETTINGS
  readonly historyRepository = new HistoryRepository()
  readonly viewStateRepository = new ViewStateRepository(this.app)

  async onload(): Promise<void> {
    await this.loadSettings()

    this.syncTheme()

    this.addSettingTab(new GanttSettingTab(this.app, this))

    projectContribution.register(this)
    basesContribution.register(this)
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
}
