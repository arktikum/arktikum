import type { TFile, Vault } from 'obsidian'

import { isInFolder } from './taskOrder.ts'

/** Modification times of the project file and its notes by path. */
export type ProjectSnapshot = ReadonlyMap<string, number>

export function takeProjectSnapshot(vault: Vault, projectFile: TFile, folderPath: string): ProjectSnapshot {
  const notes = vault.getMarkdownFiles().filter((file) => isInFolder(file.path, folderPath))
  return new Map([projectFile, ...notes].map((file) => [file.path, file.stat.mtime]))
}

export function isSameSnapshot(a: ProjectSnapshot, b: ProjectSnapshot): boolean {
  return a.size === b.size && [...a].every(([path, modifiedAt]) => b.get(path) === modifiedAt)
}
