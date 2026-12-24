import assert from 'node:assert/strict'
import { TFile, TFolder } from 'obsidian'
import { describe, it } from 'vitest'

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

    assert.equal(readContent(), withFrontmatter('category: todo', 'start: 2026-12-24', 'end: 2026-12-28'))
  })

  it('saves only the start for a milestone', async () => {
    const { app, readContent } = createVault('task.md', withFrontmatter('start: 2026-12-01'))

    await new TaskRepository(app).setTaskDates('task.md', start, start)

    assert.equal(readContent(), withFrontmatter('start: 2026-12-24'))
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

describe('TaskRepository with other property names', () => {
  const properties = { start: 'from', end: 'due', depends: 'blockedBy' }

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
