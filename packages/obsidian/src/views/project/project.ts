import type { GanttFileMeta, KanbanColumn } from '@arktikum/arktikum-core'
import type { BoardModel } from '@arktikum/arktikum-core/board'
import type { App, Vault } from 'obsidian'

import { TFile, TFolder } from 'obsidian'

import type { ProjectItem } from '../../models/projectItem.ts'

import { createBoardModel, getCategories } from '../../domain/createBoardModel.ts'
import { addMissingColumns, DEFAULT_COLUMNS, toBoardColumns } from '../../domain/kanbanColumns.ts'
import { parseTaskMeta } from '../../persistence/task.ts'
import { sortByTaskOrder, toVaultPaths } from './taskOrder.ts'

export interface ProjectBoard {
  model: BoardModel
  /** The given columns, plus the ones that were only found in tasks. */
  columns: readonly KanbanColumn[]
}

/**
 * Builds the board model for a project folder.
 *
 * Every subfolder becomes a summary task (the project folder itself is not shown), every markdown file becomes a task
 * (or milestone) driven by its frontmatter.
 */
export async function buildBoardModel(
  app: App,
  folderPath: string,
  order: readonly string[] = [],
  kanbanOrder: readonly string[] = [],
  savedColumns: readonly KanbanColumn[] = DEFAULT_COLUMNS
): Promise<ProjectBoard> {
  const { vault } = app
  const folder = resolveFolder(vault, folderPath)
  const items: ProjectItem[] = []

  const collectChildren = async (current: TFolder, parentId: string | null): Promise<void> => {
    const children = current.children.filter(
      (child): child is TFile | TFolder =>
        child instanceof TFolder || (child instanceof TFile && child.extension === 'md')
    )
    const subfolders = children.filter((child) => child instanceof TFolder)
    const files = children.filter((child) => child instanceof TFile)

    for (const child of sortByTaskOrder([...subfolders, ...files], order, folder.path)) {
      if (child instanceof TFolder) {
        items.push({ type: 'group', id: child.path, name: child.name, parentId })
        await collectChildren(child, child.path)
      } else {
        const meta = parseTaskMeta(await vault.cachedRead(child), child.basename)
        items.push({ type: 'note', file: child, meta, parentId })
      }
    }
  }

  await collectChildren(folder, null)

  const name = folder.path === vault.getRoot().path ? vault.getName() : folder.name
  const columns = addMissingColumns(savedColumns, getCategories(items))
  const model = createBoardModel(app, name, items, toBoardColumns(columns))
  return { model: { ...model, kanbanOrder: toVaultPaths(kanbanOrder, folder.path) }, columns }
}

function resolveFolder(vault: Vault, path: string): TFolder {
  const folder = path === '' || path === '/' ? vault.getRoot() : vault.getAbstractFileByPath(path)
  if (folder instanceof TFolder) {
    return folder
  }
  throw new Error(`Folder not found: ${path}`)
}

/**
 * Resolves the project folder a `.project` marker file points at.
 * Defaults to the folder containing the marker file.
 */
export function resolveProjectFolder(file: TFile, meta: GanttFileMeta): string {
  if (meta.folder !== undefined) {
    return meta.folder.replace(/^\/+|\/+$/g, '')
  }
  return file.parent?.path ?? ''
}
