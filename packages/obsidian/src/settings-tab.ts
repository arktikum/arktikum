import type { GanttSettings } from '@arktikum/arktikum-core'
import type { SettingDefinitionItem } from 'obsidian'

import { PluginSettingTab } from 'obsidian'

const SETTING_DEFINITIONS: SettingDefinitionItem<keyof GanttSettings>[] = [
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
  getSettingDefinitions(): SettingDefinitionItem[] {
    return SETTING_DEFINITIONS
  }
}
