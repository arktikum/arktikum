import assert from 'node:assert/strict'
import { TFile, TFolder } from 'obsidian'
import { describe, it } from 'vitest'
import { parse } from 'yaml'

import { DEFAULT_TASK_PROPERTIES } from '../../src/models/task.ts'
import { parseTaskMeta } from '../../src/persistence/task.ts'
import { TaskRepository } from '../../src/store/taskRepository.ts'
import { createVault, withFrontmatter } from '../mocks/vault.ts'

describe('TaskRepository.setCategory', () => {
  it('saves the category and keeps the other fields', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('type: bug', 'category: todo'))

    await new TaskRepository(app).setCategory('task.md', 'done')

    assert.equal(readContent(), withFrontmatter('type: bug', 'category: done'))
  })

  it('removes the category when the task becomes unassigned', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('type: bug', 'category: todo'))

    await new TaskRepository(app).setCategory('task.md', 'unassigned')

    assert.equal(readContent(), withFrontmatter('type: bug'))
  })
})

describe('TaskRepository.setProgress', () => {
  it('saves the progress and keeps the other fields', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('type: bug', 'progress: 10'))

    await new TaskRepository(app).setProgress('task.md', 60)

    assert.equal(readContent(), withFrontmatter('type: bug', 'progress: 60'))
  })
})

describe('TaskRepository.setTaskDates', () => {
  const start = new Date('2026-12-24')
  const end = new Date('2026-12-28')

  it('saves both dates for a task that had none', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('category: todo'))

    await new TaskRepository(app).setTaskDates('task.md', start, end)

    assert.equal(readContent(), withFrontmatter('category: todo', 'start: 2026-12-24', 'end: 2026-12-27'))
  })

  it('saves only the start for a milestone', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('start: 2026-12-01'))

    await new TaskRepository(app).setTaskDates('task.md', start, start)

    assert.equal(readContent(), withFrontmatter('start: 2026-12-24'))
  })
})

describe('TaskRepository.setTaskDates after a drag', () => {
  async function drag(lines: string[], start: string, end: string, endIsLastDay = false) {
    const { app, readContent } = createVault('task.md', withFrontmatter(...lines))
    const repository = new TaskRepository(app, { ...DEFAULT_TASK_PROPERTIES, endIsLastDay })
    await repository.setTaskDates('task.md', new Date(start), new Date(end))
    return readContent()
  }

  it('saves the nearest day', async () => {
    const content = await drag(['start: 2026-12-01', 'end: 2026-12-03'], '2026-12-04T22:30Z', '2026-12-07T01:15Z')

    assert.equal(content, withFrontmatter('start: 2026-12-05', 'end: 2026-12-07'))
  })

  it('keeps the time of a date', async () => {
    const content = await drag(['start: 2026-12-01', 'end: 2026-12-03T17:00'], '2026-12-02T01:00Z', '2026-12-04T18:00Z')

    assert.equal(content, withFrontmatter('start: 2026-12-02', 'end: 2026-12-04T17:00'))
  })

  it('saves at least one day when a task is made shorter', async () => {
    const lines = ['start: 2026-12-01', 'end: 2026-12-03']

    assert.equal(
      await drag(lines, '2026-12-01', '2026-12-01T03:00Z'),
      withFrontmatter('start: 2026-12-01', 'end: 2026-12-02')
    )
    assert.equal(
      await drag(lines, '2026-12-01', '2026-12-01T03:00Z', true),
      withFrontmatter('start: 2026-12-01', 'end: 2026-12-01')
    )
  })

  it('saves the last day when the end date is the last day', async () => {
    const content = await drag(['start: 2026-12-01', 'end: 2026-12-01'], '2026-12-31', '2027-01-01', true)

    assert.equal(content, withFrontmatter('start: 2026-12-31', 'end: 2026-12-31'))
  })

  it('does not change the last day when nothing moved', async () => {
    const lines = ['start: 2026-12-01', 'end: 2026-12-03']

    assert.equal(await drag(lines, '2026-12-01', '2026-12-04', true), withFrontmatter(...lines))
  })
})

describe('TaskRepository dependencies', () => {
  /** `Design` is a folder, so its name can be read without a second file in the vault. */
  function createDependentTask(...depends: string[]) {
    const { app, readContent } = createVault(
      'Build.md',
      withFrontmatter('depends:', ...depends.map((item) => `  - "${item}"`))
    )
    const folder = Object.assign(new TFolder(), { path: 'Design', name: 'Design' })
    const otherNote = Object.assign(new TFile(), { path: 'Other/Design.md', basename: 'Design' })
    const note = app.vault.getAbstractFileByPath('Build.md')
    app.vault.getAbstractFileByPath = (path) => ({ Design: folder, 'Other/Design.md': otherNote })[path] ?? note
    app.metadataCache.fileToLinktext = (file) => file.path.replace(/\.md$/, '')
    app.metadataCache.getFirstLinkpathDest = (linkPath) => (linkPath === 'Other/Design' ? otherNote : null)

    const readDepends = () => parseTaskMeta(readContent(), 'Build').depends?.map(({ name, type }) => `${name} ${type}`)
    return { repository: new TaskRepository(app), readDepends }
  }

  it('keeps other links when a dependency is added', async () => {
    const { repository, readDepends } = createDependentTask('[[Research|the research]]', '[[Other/Design]]')

    await repository.setDependency('Design', 'Build.md', 'FS')

    assert.deepEqual(readDepends(), ['Design FS', '[[Research|the research]] FS', '[[Other/Design]] FS'])
  })

  it('saves a new dependency as a link', async () => {
    const { repository, readDepends } = createDependentTask('Research')

    await repository.setDependency('Other/Design.md', 'Build.md', 'SS')

    assert.deepEqual(readDepends(), ['[[Other/Design]] SS', 'Research FS'])
  })

  it('keeps the link when only the type changes', async () => {
    const { repository, readDepends } = createDependentTask('[[Design]]')

    await repository.setDependency('Design', 'Build.md', 'SS')

    assert.deepEqual(readDepends(), ['[[Design]] SS'])
  })

  it('removes only the link to the predecessor', async () => {
    const { repository, readDepends } = createDependentTask('[[Design]]', '[[Other/Design]]', 'Research')

    await repository.removeDependency('Design', 'Build.md')

    assert.deepEqual(readDepends(), ['[[Other/Design]] FS', 'Research FS'])
  })
})

describe('TaskRepository dependencies of TaskNotes', () => {
  const properties = { ...DEFAULT_TASK_PROPERTIES, depends: 'blockedBy' }
  const research = ['  - uid: "[[Research]]"', '    reltype: FINISHTOFINISH', '    gap: P1M', '    note: mine']
  const design = ['  - uid: Work/Design.md', '    reltype: FINISHTOSTART', '    gap: PT4H']

  function createTask(...lines: string[]) {
    const { app, readContent } = createVault('Build.md', withFrontmatter('type: task', ...lines))
    const note = app.vault.getAbstractFileByPath('Build.md')
    const designNote = Object.assign(new TFile(), { path: 'Work/Design.md', basename: 'Design' })
    app.vault.getAbstractFileByPath = (path) => (path === 'Work/Design.md' ? designNote : note)
    app.metadataCache.fileToLinktext = () => 'Work/Design'
    const readBlockedBy = () => (parse(readContent().split('---\n')[1] ?? '') as Record<string, unknown>)['blockedBy']
    return { repository: new TaskRepository(app, properties), readBlockedBy }
  }

  const RESEARCH = { uid: '[[Research]]', reltype: 'FINISHTOFINISH', gap: 'P1M', note: 'mine' }

  it('adds an item and keeps the others', async () => {
    const { repository, readBlockedBy } = createTask('blockedBy:', ...research)

    await repository.setDependency('Work/Design.md', 'Build.md', 'FS')

    assert.deepEqual(readBlockedBy(), [{ uid: '[[Work/Design]]', reltype: 'FINISHTOSTART' }, RESEARCH])
  })

  it('adds the first item in the format of TaskNotes', async () => {
    const { repository, readBlockedBy } = createTask()

    await repository.setDependency('Work/Design.md', 'Build.md', 'SF', 1.5)

    assert.deepEqual(readBlockedBy(), [{ uid: '[[Work/Design]]', reltype: 'STARTTOFINISH', gap: 'PT36H' }])
  })

  it('changes only the type', async () => {
    const { repository, readBlockedBy } = createTask('blockedBy:', ...research, ...design)

    await repository.setDependency('Work/Design.md', 'Build.md', 'SS')

    assert.deepEqual(readBlockedBy(), [{ uid: 'Work/Design.md', reltype: 'STARTTOSTART', gap: 'PT4H' }, RESEARCH])
  })

  it('removes one item and keeps the others, even the ones that cannot be read', async () => {
    const { repository, readBlockedBy } = createTask('blockedBy:', ...design, '  - other: value', ...research)

    await repository.removeDependency('Work/Design.md', 'Build.md')

    assert.deepEqual(readBlockedBy(), [RESEARCH, { other: 'value' }])
  })
})

describe('TaskRepository with other property names', () => {
  const properties = { start: 'from', end: 'due', depends: 'blockedBy', endIsLastDay: false }

  it('saves to the chosen properties and leaves the default ones alone', async () => {
    const lines = ['type: task', 'start: 1', 'depends: mine', 'from: 2026-12-01', 'due: 2026-12-02']
    const { app, readContent } = createVault('task.md', withFrontmatter(...lines, 'blockedBy:', '  - Design'))
    const folder = Object.assign(new TFolder(), { path: 'Design', name: 'Design' })
    const file = app.vault.getAbstractFileByPath('task.md')
    app.vault.getAbstractFileByPath = (path) => (path === 'Design' ? folder : file)
    const repository = new TaskRepository(app, properties)

    await repository.setTaskDates('task.md', new Date('2026-12-24'), new Date('2026-12-28'))
    await repository.removeDependency('Design', 'task.md')

    assert.equal(
      readContent(),
      withFrontmatter('type: task', 'start: 1', 'depends: mine', 'from: 2026-12-24', 'due: 2026-12-28')
    )
  })
})
