import type { TaskId } from '@arktikum/gantt-core'
import type { App } from 'obsidian'

import { Notice, TFile } from 'obsidian'

/** Folders and groups are shown as tasks too, but they have no note to open. */
export function openTask(app: App, taskId: TaskId): void {
  const file = app.vault.getAbstractFileByPath(String(taskId))
  if (!(file instanceof TFile)) {
    return
  }

  app.workspace
    .getLeaf(false)
    .openFile(file)
    .catch((error: unknown) => {
      const reason = error instanceof Error ? error.message : String(error)
      new Notice(`Arktikum: failed to open task — ${reason}`)
    })
}
