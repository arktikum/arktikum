import type { TaskMeta } from '@arktikum/arktikum-core'
import type { TFile } from 'obsidian'

export interface ProjectGroup {
  type: 'group'
  id: string
  name: string
  parentId: string | null
}

export interface ProjectNote {
  type: 'note'
  file: TFile
  meta: TaskMeta
  parentId: string | null
}

/** Groups and notes from top to bottom. */
export type ProjectItem = ProjectGroup | ProjectNote
