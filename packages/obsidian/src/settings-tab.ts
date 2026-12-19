import type { TimeScaleUnit } from '@arktikum/gantt-core'
import type { App } from 'obsidian'

import { PluginSettingTab, Setting } from 'obsidian'

import type ArktikumGanttPlugin from './main'

const UNIT_OPTIONS: Record<string, string> = {
  hour: 'Hours',
  day: 'Days',
  week: 'Weeks',
  month: 'Months',
  quarter: 'Quarters',
  year: 'Years',
}

export class GanttSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: ArktikumGanttPlugin
  ) {
    super(app, plugin)
  }

  display(): void {
    const { containerEl } = this
    containerEl.empty()

    new Setting(containerEl)
      .setName('Default time unit')
      .setDesc('Time scale used when rendering a project.')
      .addDropdown((dropdown) => {
        dropdown
          .addOptions(UNIT_OPTIONS)
          .setValue(this.plugin.settings.defaultUnit)
          .onChange(async (value) => {
            this.plugin.settings.defaultUnit = value as TimeScaleUnit
            await this.plugin.saveSettings()
          })
      })

    new Setting(containerEl)
      .setName('Default zoom')
      .setDesc('Pixels per time unit.')
      .addSlider((slider) => {
        slider
          .setLimits(5, 200, 1)
          .setValue(this.plugin.settings.defaultZoom)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.defaultZoom = value
            await this.plugin.saveSettings()
          })
      })

    new Setting(containerEl)
      .setName('Row height')
      .setDesc('Height of each task row in pixels.')
      .addSlider((slider) => {
        slider
          .setLimits(24, 60, 1)
          .setValue(this.plugin.settings.rowHeight)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.rowHeight = value
            await this.plugin.saveSettings()
          })
      })

    new Setting(containerEl)
      .setName('Task list width')
      .setDesc('Width of the task name column in pixels.')
      .addSlider((slider) => {
        slider
          .setLimits(160, 400, 10)
          .setValue(this.plugin.settings.listWidth)
          .setDynamicTooltip()
          .onChange(async (value) => {
            this.plugin.settings.listWidth = value
            await this.plugin.saveSettings()
          })
      })
  }
}
