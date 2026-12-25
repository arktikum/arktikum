import { addIcon, TFile, TFolder } from 'obsidian'

import type ArktikumPlugin from '../../main'

import { DEFAULT_COLUMNS } from '../../domain/kanbanColumns.ts'
import { ARKTIKUM_ICON_ID, ARKTIKUM_ICON_SVG } from '../../icons.ts'
import { GANTT_FILE_VIEW_TYPE, GanttFileView, PROJECT_FILE_EXTENSION } from './file-view'
import { stringifyGanttFileMeta } from './persistence/project.ts'

export function register(plugin: ArktikumPlugin): void {
  addIcon(ARKTIKUM_ICON_ID, ARKTIKUM_ICON_SVG)

  registerView(plugin)
  registerCommand(plugin)
  registerFileMenu(plugin)
}

function registerView(plugin: ArktikumPlugin): void {
  const { app, viewStateRepository } = plugin

  plugin.registerView(GANTT_FILE_VIEW_TYPE, (leaf) => new GanttFileView(leaf, plugin))
  plugin.registerExtensions([PROJECT_FILE_EXTENSION], GANTT_FILE_VIEW_TYPE)

  plugin.registerEvent(app.vault.on('rename', (file, oldPath) => viewStateRepository.handleRename(oldPath, file.path)))
  plugin.registerEvent(app.vault.on('delete', (file) => viewStateRepository.handleDelete(file.path)))
}

function registerCommand(plugin: ArktikumPlugin): void {
  const { vault, workspace } = plugin.app

  plugin.addCommand({
    id: 'create-gantt-project-file',
    name: 'Create project file',
    callback: () => {
      const folder = workspace.getActiveFile()?.parent ?? vault.getRoot()
      void createProjectFile(plugin, folder)
    },
  })
}

function registerFileMenu(plugin: ArktikumPlugin): void {
  plugin.registerEvent(
    plugin.app.workspace.on('file-menu', (menu, file) => {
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
            void createProjectFile(plugin, folder)
          })
      })
    })
  )
}

async function createProjectFile(plugin: ArktikumPlugin, folder: TFolder): Promise<void> {
  const { vault, workspace } = plugin.app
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

  const file: TFile = await vault.create(path, stringifyGanttFileMeta({ folder: folderPath, columns: DEFAULT_COLUMNS }))
  await workspace.getLeaf('tab').openFile(file, { active: true, eState: { rename: 'all' } })
}

function joinPath(folderPath: string, fileName: string): string {
  return folderPath === '' ? fileName : `${folderPath}/${fileName}`
}
