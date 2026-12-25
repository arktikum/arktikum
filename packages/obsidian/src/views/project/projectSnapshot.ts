import type { Vault } from 'obsidian'

import { TFile, TFolder } from 'obsidian'

/** Modification times of the project file and its notes by path. */
export type ProjectSnapshot = ReadonlyMap<string, number>

export function takeProjectSnapshot(vault: Vault, projectFile: TFile, folderPath: string): ProjectSnapshot {
  const folder = folderPath === '' || folderPath === '/' ? vault.getRoot() : vault.getAbstractFileByPath(folderPath)
  const notes = folder instanceof TFolder ? getNotes(folder) : []
  return new Map([projectFile, ...notes].map((file) => [file.path, file.stat.mtime]))
}

export function isSameSnapshot(a: ProjectSnapshot, b: ProjectSnapshot): boolean {
  return a.size === b.size && [...a].every(([path, modifiedAt]) => b.get(path) === modifiedAt)
}

function getNotes(folder: TFolder): TFile[] {
  return folder.children.flatMap((child) => {
    if (child instanceof TFolder) {
      return getNotes(child)
    }
    return child instanceof TFile && child.extension === 'md' ? [child] : []
  })
}
