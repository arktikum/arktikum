import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { parseTaskMeta, updateTaskMeta } from '../../src/persistence/task.ts'
import { createVault, withFrontmatter } from '../mocks/vault.ts'

describe('parseTaskMeta', () => {
  it('reads task fields', () => {
    const content = withFrontmatter(
      'name: Design',
      'start: 2026-01-05',
      'end: 2026-01-10',
      'progress: 50',
      'type: task'
    )

    const task = parseTaskMeta(content, 'file-name')

    assert.equal(task.name, 'Design')
    assert.equal(task.start, '2026-01-05')
    assert.equal(task.end, '2026-01-10')
    assert.equal(task.progress, 50)
    assert.equal(task.type, 'task')
  })

  it('reads dependencies with and without a type', () => {
    const content = withFrontmatter('depends: [Design, "Build [SS]"]')

    const task = parseTaskMeta(content, 'file-name')

    assert.deepEqual(task.depends, [
      { name: 'Design', type: 'FS', lag: 0 },
      { name: 'Build', type: 'SS', lag: 0 },
    ])
  })

  it.each([
    ['tags: [frontend, "#design", frontend, 2027]', ['frontend', 'design', '2027']],
    ['tags: frontend, design', ['frontend', 'design']],
    ['tags: [null, ""]', undefined],
    ['tags:', undefined],
    ['type: task', undefined],
  ])('reads tags from "%s"', (line, tags) => {
    assert.deepEqual(parseTaskMeta(withFrontmatter(line), 'file-name').tags, tags)
  })

  it('reads the category', () => {
    const task = parseTaskMeta(withFrontmatter('category: in-progress'), 'file-name')

    assert.equal(task.category, 'in-progress')
  })

  it('reads a custom category', () => {
    assert.equal(parseTaskMeta(withFrontmatter('category: someday'), 'file-name').category, 'someday')
    assert.equal(parseTaskMeta(withFrontmatter('category: 1'), 'file-name').category, '1')
  })

  it('has no category when the task is unassigned', () => {
    const task = parseTaskMeta(withFrontmatter('category: unassigned'), 'file-name')

    assert.equal(task.category, undefined)
  })

  it('uses the file name when there is no frontmatter', () => {
    assert.deepEqual(parseTaskMeta('Some text', 'file-name'), { name: 'file-name' })
  })
})

describe('updateTaskMeta', () => {
  it('saves a new date and keeps the other fields', async () => {
    const { app, file, readContent } = createVault('task.md', withFrontmatter('name: Design', 'start: 2026-01-05'))

    await updateTaskMeta(app, file, (task) => ({ ...task, start: '2026-01-06' }))

    assert.equal(readContent(), withFrontmatter('name: Design', 'start: 2026-01-06'))
  })

  it('keeps fields that are not in the update', async () => {
    const { app, file, readContent } = createVault(
      'task.md',
      withFrontmatter('type: bug', 'progress: 50%', 'dependencies: Design', 'start: 2026-01-05')
    )

    await updateTaskMeta(app, file, () => ({ start: '2026-01-06' }))

    assert.equal(
      readContent(),
      withFrontmatter('type: bug', 'progress: 50%', 'dependencies: Design', 'start: 2026-01-06')
    )
  })
})
