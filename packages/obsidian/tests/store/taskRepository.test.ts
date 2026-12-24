import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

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
