import type { App } from 'obsidian'

import assert from 'node:assert/strict'
import { TFile, TFolder } from 'obsidian'
import { afterEach, beforeEach, describe, it, vi } from 'vitest'

import { DEFAULT_COLUMNS } from '../../../src/domain/kanbanColumns.ts'
import { buildBoardModel } from '../../../src/views/project/project.ts'
import { withFrontmatter } from '../../mocks/vault.ts'

function createFile(path: string): TFile {
  const name = path.split('/').pop() ?? path
  return Object.assign(new TFile(), { path, name, basename: name.replace(/\.md$/, ''), extension: 'md' })
}

function createFolder(path: string, children: (TFile | TFolder)[]): TFolder {
  return Object.assign(new TFolder(), { path, name: path.split('/').pop() ?? '', children })
}

function createApp(
  root: TFolder,
  folders: TFolder[] = [],
  contents: Record<string, string> = {},
  links: Record<string, TFile> = {}
): App {
  return {
    vault: {
      getName: () => 'My vault',
      getRoot: () => root,
      getAbstractFileByPath: (path: string) => folders.find((folder) => folder.path === path) ?? null,
      cachedRead: async (file: TFile) => contents[file.path] ?? '',
    },
    metadataCache: { getFirstLinkpathDest: (linkPath: string) => links[linkPath] ?? null },
  } as unknown as App
}

describe('buildBoardModel', () => {
  it('skips the project folder and keeps its subfolders as summary tasks', async () => {
    const work = createFolder('Work', [
      createFolder('Work/Design', [createFile('Work/Design/Mockups.md')]),
      createFile('Work/Plan.md'),
    ])

    const { model } = await buildBoardModel(createApp(createFolder('/', [work]), [work]), 'Work')

    assert.equal(model.name, 'Work')
    assert.deepEqual(
      model.tasks.map(({ id, type, parentId }) => ({ id, type, parentId })),
      [
        { id: 'Work/Design', type: 'summary', parentId: null },
        { id: 'Work/Design/Mockups.md', type: 'task', parentId: 'Work/Design' },
        { id: 'Work/Plan.md', type: 'task', parentId: null },
      ]
    )
  })

  it('skips the vault root when the project is the whole vault', async () => {
    const { model } = await buildBoardModel(createApp(createFolder('/', [createFile('Plan.md')])), '')

    assert.equal(model.name, 'My vault')
    assert.deepEqual(
      model.tasks.map(({ id, parentId }) => ({ id, parentId })),
      [{ id: 'Plan.md', parentId: null }]
    )
  })

  it('adds a column for a category that has none', async () => {
    const root = createFolder('/', [createFile('a.md'), createFile('b.md'), createFile('c.md')])
    const app = createApp(root, [], {
      'a.md': withFrontmatter('category: code-review'),
      'b.md': withFrontmatter('category: code-review'),
      'c.md': withFrontmatter('category: done'),
    })

    const { columns, model } = await buildBoardModel(app, '')

    assert.deepEqual(columns, [...DEFAULT_COLUMNS, { id: 'code-review', name: 'Code Review', color: '#3b82f6' }])
    assert.deepEqual(
      model.columns.map((column) => column.id),
      ['todo', 'in-progress', 'done', 'code-review', 'unassigned']
    )
    assert.equal(model.tasks[0]?.columnId, 'code-review')
  })

  it('marks the tasks without dates', async () => {
    const root = createFolder('/', [createFile('a.md'), createFile('b.md'), createFile('c.md')])
    const app = createApp(root, [], {
      'b.md': withFrontmatter('type: milestone'),
      'c.md': withFrontmatter('end: 2026-12-10'),
    })

    const { model } = await buildBoardModel(app, '')

    assert.deepEqual(
      model.tasks.map(({ undated }) => undated),
      [true, true, undefined]
    )
  })

  it('returns the same columns when every category has one', async () => {
    const app = createApp(createFolder('/', [createFile('a.md'), createFile('b.md')]), [], {
      'a.md': withFrontmatter('category: todo'),
    })

    const { columns } = await buildBoardModel(app, '')

    assert.equal(columns, DEFAULT_COLUMNS)
  })

  it('does not add a column for a summary task', async () => {
    const app = createApp(createFolder('/', [createFile('a.md')]), [], {
      'a.md': withFrontmatter('type: summary', 'category: epic'),
    })

    const { columns } = await buildBoardModel(app, '')

    assert.equal(columns, DEFAULT_COLUMNS)
  })
})

describe('buildBoardModel dates', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 23, 30) })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    ['no dates', [], '2026-12-24', '2026-12-25'],
    ['only an end', ['end: 2026-12-10'], '2026-12-10', '2026-12-11'],
    ['only a start', ['type: task', 'start: 2026-12-10'], '2026-12-10', '2026-12-11'],
    ['both dates', ['start: 2026-12-10', 'end: 2026-12-15'], '2026-12-10', '2026-12-16'],
    ['one day', ['start: 2026-12-10', 'end: 2026-12-10'], '2026-12-10', '2026-12-11'],
  ])('resolves the dates of a task with %s', async (_case, frontmatter, start, end) => {
    const app = createApp(createFolder('/', [createFile('a.md')]), [], { 'a.md': withFrontmatter(...frontmatter) })

    const { model } = await buildBoardModel(app, '')

    assert.deepEqual(model.tasks[0]?.startDate, new Date(start))
    assert.deepEqual(model.tasks[0]?.endDate, new Date(end))
  })

  it('shows a milestone without a date today', async () => {
    const app = createApp(createFolder('/', [createFile('a.md')]), [], { 'a.md': withFrontmatter('type: milestone') })

    const { model } = await buildBoardModel(app, '')

    assert.deepEqual(model.tasks[0]?.startDate, new Date('2026-12-24'))
  })

  it('includes today in the timeline when a task has no dates', async () => {
    const app = createApp(createFolder('/', [createFile('a.md'), createFile('b.md')]), [], {
      'a.md': withFrontmatter('start: 2026-03-02', 'end: 2026-03-05'),
    })

    const { model } = await buildBoardModel(app, '')

    assert.ok(model.end && model.end > new Date('2026-12-25'))
  })
})

describe('buildBoardModel dependencies', () => {
  const design = createFile('Work/Design.md')
  const designReview = createFile('Work/Review/Design.md')
  const build = createFile('Work/Build.md')
  const outside = createFile('Other/Design.md')
  const work = createFolder('Work', [design, build, createFolder('Work/Review', [designReview])])
  const links = { 'Work/Design': design, 'Review/Design': designReview, 'Other/Design': outside }

  const getPredecessors = async (depends: string) => {
    const contents = { [build.path]: withFrontmatter(`depends: ${depends}`) }
    const { model } = await buildBoardModel(createApp(createFolder('/', [work]), [work], contents, links), 'Work')
    assert.ok(model.dependencies?.every((dependency) => dependency.successorId === build.path))
    return model.dependencies?.map(({ predecessorId, type }) => `${predecessorId} ${type}`)
  }

  it.each([
    ['a link with a path', '["[[Work/Design]]"]', ['Work/Design.md FS']],
    ['a link to another note with the same name', '["[[Review/Design]]"]', ['Work/Review/Design.md FS']],
    ['a link with an alias, a heading and a type', '["[[Work/Design#Goals|the design]] [SS]"]', ['Work/Design.md SS']],
    ['a link without quotes', '[[Work/Design]]', ['Work/Design.md FS']],
    [
      'links without quotes in a list',
      '\n  - [[Work/Design]]\n  - [[Review/Design]]',
      ['Work/Design.md FS', 'Work/Review/Design.md FS'],
    ],
    ['a link to a folder', '["[[Review]]"]', ['Work/Review FS']],
    ['a plain folder name', '[Review]', ['Work/Review FS']],
    ['the same task listed twice', '["[[Work/Design]] [SS]", "[[Work/Design|again]]"]', ['Work/Design.md SS']],
    ['two links in one line', '"[[Work/Design]], [[Review/Design]]"', []],
    ['a link to a note outside the project', '["[[Other/Design]]"]', []],
  ])('resolves %s', async (_case, depends, expected) => {
    assert.deepEqual(await getPredecessors(depends), expected)
  })

  it('adds dependencies to the right note when two notes share a name', async () => {
    const contents = { [design.path]: withFrontmatter('depends: [Build]') }
    const { model } = await buildBoardModel(createApp(createFolder('/', [work]), [work], contents), 'Work')

    assert.deepEqual(
      model.dependencies?.map(({ successorId }) => successorId),
      [design.path]
    )
  })
})
