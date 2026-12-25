import type { BasesAllOptions, BasesPropertyId } from 'obsidian'

import { parsePropertyId } from 'obsidian'

import type ArktikumPlugin from '../../main'

import { DEFAULT_TASK_PROPERTIES, type TaskProperties } from '../../models/task.ts'
import { GANTT_BASES_VIEW_TYPE, GanttBasesView } from './bases-view'

export function register(plugin: ArktikumPlugin): void {
  plugin.registerBasesView(GANTT_BASES_VIEW_TYPE, {
    name: 'Gantt',
    icon: 'gantt-chart',
    factory: (controller, containerEl) => new GanttBasesView(controller, containerEl, plugin),
    options: getViewOptions,
  })
}

/** Only note properties can be chosen, because the chart also writes to them. */
function getViewOptions(): BasesAllOptions[] {
  const createOption = (key: keyof TaskProperties, displayName: string): BasesAllOptions => ({
    type: 'property',
    key,
    displayName,
    default: `note.${DEFAULT_TASK_PROPERTIES[key]}`,
    filter: (propertyId: BasesPropertyId) => parsePropertyId(propertyId).type === 'note',
  })
  return [createOption('start', 'Start date'), createOption('end', 'End date'), createOption('depends', 'Dependencies')]
}
