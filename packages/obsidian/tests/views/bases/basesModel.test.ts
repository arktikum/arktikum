import type { App, BasesEntryGroup } from 'obsidian'

import assert from 'node:assert/strict'
import { TFile } from 'obsidian'
import { describe, it } from 'vitest'

import { DEFAULT_TASK_PROPERTIES } from '../../../src/models/task.ts'
import { buildBasesModel, hasSameTasks } from '../../../src/views/bases/basesModel.ts'

const DATES = { start: '2027-01-11', end: '2027-01-13' }

type Notes = Record<string, Record<string, unknown>>

function createGroup(key: string | null, notes: Notes): BasesEntryGroup {
  const entries = Object.keys(notes).map((path) => {
    const basename = path
      .split('/')
      .pop()
      ?.replace(/\.\w+$/, '')
    return { file: Object.assign(new TFile(), { path, basename, extension: path.split('.').pop() }) }
  })
  return { key, hasKey: () => key !== null, entries } as unknown as BasesEntryGroup
}

function build(groups: Record<string, Notes> | Notes[], properties = DEFAULT_TASK_PROPERTIES) {
  const list: [string | null, Notes][] = Array.isArray(groups)
    ? groups.map((notes) => [null, notes])
    : Object.entries(groups)
  const frontmatter = Object.assign({}, ...list.map(([, notes]) => notes)) as Notes
  const app = {
    metadataCache: {
      getFileCache: (file: TFile) => ({ frontmatter: frontmatter[file.path] }),
      getFirstLinkpathDest: () => null,
    },
  } as unknown as App
  const basesGroups = list.map(([key, notes]) => createGroup(key, notes))
  return buildBasesModel(app, 'Tasks', basesGroups, properties)
}

describe('buildBasesModel', () => {
  it('shows notes from different folders and skips files without dates', () => {
    const model = build([{ 'A/Design.md': DATES, 'B/Build.md': DATES, 'B/Note.md': {}, 'B/image.png': DATES }])

    assert.deepEqual(
      model.tasks.map(({ id, parentId }) => ({ id, parentId })),
      [
        { id: 'A/Design.md', parentId: null },
        { id: 'B/Build.md', parentId: null },
      ]
    )
  })

  it('shows the groups that have tasks as summary tasks', () => {
    const model = build({ High: { 'Design.md': DATES }, Low: { 'Build.md': DATES }, None: { 'Note.md': {} } })

    assert.deepEqual(
      model.tasks.map(({ id, type, parentId }) => ({ id, type, parentId })),
      [
        { id: 'group:High', type: 'summary', parentId: null },
        { id: 'Design.md', type: 'task', parentId: 'group:High' },
        { id: 'group:Low', type: 'summary', parentId: null },
        { id: 'Build.md', type: 'task', parentId: 'group:Low' },
      ]
    )
  })

  it('reads the chosen properties', () => {
    const notes = {
      'Design.md': { from: '2027-01-11', due: '2027-01-13', start: 'ignored' },
      'Build.md': { from: '2027-01-13', due: '2027-01-15', blockedBy: ['[[Design]]'], depends: ['ignored'] },
    }

    const model = build([notes], { start: 'from', end: 'due', depends: 'blockedBy' })

    assert.deepEqual(model.tasks[0]?.startDate, new Date('2027-01-11'))
    assert.deepEqual(model.tasks[0]?.endDate, new Date('2027-01-13'))
    assert.deepEqual(model.dependencies, [{ predecessorId: 'Design.md', successorId: 'Build.md', type: 'FS', lag: 0 }])
  })

  it('shows a date with a time on its own day in every time zone', () => {
    const model = build([{ 'Design.md': { start: '2027-01-14T22:00', end: '2027-01-19 23:00:00' } }])

    assert.deepEqual(model.tasks[0]?.startDate, new Date('2027-01-14T22:00:00Z'))
    assert.deepEqual(model.tasks[0]?.endDate, new Date('2027-01-19T23:00:00Z'))
  })

  it('ignores a date that cannot be read', () => {
    const model = build([{ 'Design.md': { start: 'next week', end: '2027-01-13' } }])

    assert.deepEqual(model.tasks[0]?.startDate, new Date('2027-01-12'))
  })
})

describe('hasSameTasks', () => {
  const notes = {
    'Design.md': DATES,
    'Build.md': { ...DATES, depends: ['Design'] },
    'Release.md': { start: '2027-01-13', depends: ['Build', 'Design'] },
  }
  const model = build([notes])

  it('ignores what the board stores differently', () => {
    const shown = {
      ...model,
      start: undefined,
      tasks: model.tasks.map((task) => (task.type === 'milestone' ? { ...task, endDate: task.startDate } : task)),
      dependencies: model.dependencies?.map(({ lag: _lag, ...dependency }) => dependency).reverse(),
    }

    assert.equal(hasSameTasks(model, shown), true)
  })

  it.each([
    ['dates', { ...notes, 'Design.md': { ...DATES, end: '2027-01-14' } }],
    ['dependencies', { ...notes, 'Build.md': DATES }],
    ['tasks', { 'Design.md': DATES }],
  ])('notices changed %s', (_case, changedNotes) => {
    assert.equal(hasSameTasks(build([changedNotes]), model), false)
  })
})
