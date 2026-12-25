import type { TAbstractFile, Vault } from 'obsidian'

import assert from 'node:assert/strict'
import { TFile, TFolder } from 'obsidian'
import { describe, it } from 'vitest'

import { isSameSnapshot, takeProjectSnapshot } from '../../../src/views/project/projectSnapshot.ts'

const PROJECT_FILE = createFile('Work/Plan.project', 1)

function createFile(path: string, mtime: number): TFile {
  return Object.assign(new TFile(), { path, extension: path.split('.').pop(), stat: { mtime } })
}

function createFolder(path: string, ...children: TAbstractFile[]): TFolder {
  return Object.assign(new TFolder(), { path, children })
}

function createVault(...workChildren: TAbstractFile[]): Vault {
  const work = createFolder('Work', PROJECT_FILE, ...workChildren)
  const root = createFolder('/', work, createFile('Other.md', 1))
  return {
    getRoot: () => root,
    getAbstractFileByPath: (path: string) => (path === 'Work' ? work : null),
  } as unknown as Vault
}

const takeSnapshot = (...children: TAbstractFile[]) =>
  takeProjectSnapshot(createVault(...children), PROJECT_FILE, 'Work')

describe('project snapshot', () => {
  const a = createFile('Work/a.md', 1)
  const subfolder = createFolder('Work/Sub', createFile('Work/Sub/b.md', 1))
  const snapshot = takeSnapshot(a, subfolder)

  it('contains the project file and the notes of the project folder', () => {
    assert.deepEqual([...snapshot.keys()].sort(), ['Work/Plan.project', 'Work/Sub/b.md', 'Work/a.md'])
  })

  it('contains all notes when the project is the whole vault', () => {
    const paths = [...takeProjectSnapshot(createVault(a), PROJECT_FILE, '').keys()]
    assert.deepEqual(paths.sort(), ['Other.md', 'Work/Plan.project', 'Work/a.md'])
  })

  it('is the same when no note has changed', () => {
    assert.equal(isSameSnapshot(snapshot, takeSnapshot(subfolder, a, createFile('Work/image.png', 5))), true)
  })

  it.each([
    ['edited', [createFile('Work/a.md', 2), subfolder]],
    ['added', [a, subfolder, createFile('Work/c.md', 1)]],
    ['deleted', [a]],
    ['renamed', [createFile('Work/new.md', 1), subfolder]],
  ])('differs when a note is %s', (_change, children) => {
    assert.equal(isSameSnapshot(snapshot, takeSnapshot(...children)), false)
  })
})
