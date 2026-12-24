import type { GanttSettings } from '@arktikum/arktikum-core'
import type { App, SettingDefinitionItem, SettingDropdownControl, SettingSliderControl } from 'obsidian'

import { PluginSettingTab, Setting } from 'obsidian'

import type ArktikumPlugin from './main'

interface GanttSettingDefinition {
  name: string
  desc: string
  control: SettingDropdownControl<'defaultUnit'> | SettingSliderControl<'defaultZoom' | 'rowHeight' | 'listWidth'>
}

const SETTING_DEFINITIONS: GanttSettingDefinition[] = [
  {
    name: 'Default time unit',
    desc: 'Time scale used when rendering a project.',
    control: {
      type: 'dropdown',
      key: 'defaultUnit',
      options: {
        hour: 'Hours',
        day: 'Days',
        week: 'Weeks',
        month: 'Months',
        quarter: 'Quarters',
        year: 'Years',
      },
    },
  },
  {
    name: 'Default zoom',
    desc: 'Pixels per time unit.',
    control: { type: 'slider', key: 'defaultZoom', min: 5, max: 200, step: 1 },
  },
  {
    name: 'Row height',
    desc: 'Height of each task row in pixels.',
    control: { type: 'slider', key: 'rowHeight', min: 24, max: 60, step: 1 },
  },
  {
    name: 'Task list width',
    desc: 'Width of the task name column in pixels.',
    control: { type: 'slider', key: 'listWidth', min: 160, max: 400, step: 10 },
  },
]

export class GanttSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    private readonly plugin: ArktikumPlugin
  ) {
    super(app, plugin)
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return SETTING_DEFINITIONS
  }

  /** Used only by Obsidian versions before 1.13, which don't support setting definitions. */
  display(): void {
    const { containerEl } = this
    containerEl.empty()

    for (const { name, desc, control } of SETTING_DEFINITIONS) {
      const setting = new Setting(containerEl).setName(name).setDesc(desc)
      if (control.type === 'dropdown') {
        setting.addDropdown((dropdown) =>
          dropdown
            .addOptions(control.options)
            .setValue(this.plugin.settings[control.key])
            .onChange((value) => this.saveSetting(control.key, value))
        )
      } else {
        setting.addSlider((slider) =>
          slider
            .setLimits(control.min, control.max, control.step)
            .setValue(this.plugin.settings[control.key])
            .setDynamicTooltip()
            .onChange((value) => this.saveSetting(control.key, value))
        )
      }
    }
  }

  private async saveSetting(key: keyof GanttSettings, value: number | string): Promise<void> {
    this.plugin.settings = { ...this.plugin.settings, [key]: value }
    await this.plugin.saveSettings()
  }
}
