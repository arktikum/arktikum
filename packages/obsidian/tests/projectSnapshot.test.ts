import type { TFile, Vault } from 'obsidian'

import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { isSameSnapshot, takeProjectSnapshot } from '../src/projectSnapshot.ts'

const PROJECT_FILE = createFile('Work/Plan.project', 1)

function createFile(path: string, mtime: number): TFile {
  return { path, stat: { mtime } } as TFile
}

function takeSnapshot(...notes: TFile[]) {
  const vault = { getMarkdownFiles: () => notes } as unknown as Vault
  return takeProjectSnapshot(vault, PROJECT_FILE, 'Work')
}

describe('project snapshot', () => {
  const snapshot = takeSnapshot(createFile('Work/a.md', 1), createFile('Work/Sub/b.md', 1))

  it('is the same when nothing in the project has changed', () => {
    const notes = [createFile('Work/Sub/b.md', 1), createFile('Work/a.md', 1), createFile('Workshop/c.md', 5)]
    assert.equal(isSameSnapshot(snapshot, takeSnapshot(...notes)), true)
  })

  it.each([
    ['edited', [createFile('Work/a.md', 2), createFile('Work/Sub/b.md', 1)]],
    ['added', [createFile('Work/a.md', 1), createFile('Work/Sub/b.md', 1), createFile('Work/c.md', 1)]],
    ['deleted', [createFile('Work/a.md', 1)]],
    ['renamed', [createFile('Work/new.md', 1), createFile('Work/Sub/b.md', 1)]],
  ])('differs when a note is %s', (_change, notes) => {
    assert.equal(isSameSnapshot(snapshot, takeSnapshot(...notes)), false)
  })
})
