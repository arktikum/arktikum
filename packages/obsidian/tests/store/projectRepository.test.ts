import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { ProjectRepository } from '../../src/store/projectRepository.ts'
import { createVault, withFrontmatter } from '../mocks/vault.ts'

describe('ProjectRepository', () => {
  it('saves zoom and keeps the other fields', async () => {
    const { app, file, readContent } = createVault(
      'project.gantt',
      withFrontmatter('zoom: 40', 'unit: fortnight', 'tags: work')
    )

    await new ProjectRepository(app).setZoom(file, 50)

    assert.equal(readContent(), withFrontmatter('zoom: 50', 'unit: fortnight', 'tags: work'))
  })

  it('saves unit and keeps the other fields', async () => {
    const { app, file, readContent } = createVault(
      'project.gantt',
      withFrontmatter('zoom: wide', 'unit: day', 'tags: work')
    )

    await new ProjectRepository(app).setUnit(file, 'week')

    assert.equal(readContent(), withFrontmatter('zoom: wide', 'unit: week', 'tags: work'))
  })
  it('saves task order and keeps the other fields', async () => {
    const { app, file, readContent } = createVault('project.gantt', withFrontmatter('zoom: 40', 'tags: work'))

    await new ProjectRepository(app).setTaskOrder(file, ['Design', 'Design/Mockups.md'])

    assert.equal(
      readContent(),
      withFrontmatter('zoom: 40', 'tags: work', 'order:', '  - Design', '  - Design/Mockups.md')
    )
  })

  it('saves Kanban order separately from task order', async () => {
    const { app, file, readContent } = createVault('project.gantt', withFrontmatter('order:', '  - a.md', '  - b.md'))

    await new ProjectRepository(app).setKanbanOrder(file, ['b.md', 'a.md'])

    assert.equal(
      readContent(),
      withFrontmatter('order:', '  - a.md', '  - b.md', 'kanbanOrder:', '  - b.md', '  - a.md')
    )
  })

  it('saves columns and keeps the other fields', async () => {
    const { app, file, readContent } = createVault('project.gantt', withFrontmatter('zoom: 40'))

    await new ProjectRepository(app).setColumns(file, [{ id: 'todo', name: 'To Do', color: '#8b8b8b' }])

    assert.equal(
      readContent(),
      withFrontmatter('zoom: 40', 'columns:', '  - id: todo', '    name: To Do', '    color: "#8b8b8b"')
    )
  })
})
