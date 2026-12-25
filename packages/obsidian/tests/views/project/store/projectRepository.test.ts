import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { ProjectRepository } from '../../../../src/views/project/store/projectRepository.ts'
import { createVault, withFrontmatter } from '../../../mocks/vault.ts'

describe('ProjectRepository', () => {
  it('saves task order and keeps the other fields', async () => {
    const { app, file, readContent } = createVault('plan.project', withFrontmatter('zoom: 40', 'tags: work'))

    await new ProjectRepository(app).setTaskOrder(file, ['Design', 'Design/Mockups.md'])

    assert.equal(
      readContent(),
      withFrontmatter('zoom: 40', 'tags: work', 'order:', '  - Design', '  - Design/Mockups.md')
    )
  })

  it('saves Kanban order separately from task order', async () => {
    const { app, file, readContent } = createVault('plan.project', withFrontmatter('order:', '  - a.md', '  - b.md'))

    await new ProjectRepository(app).setKanbanOrder(file, ['b.md', 'a.md'])

    assert.equal(
      readContent(),
      withFrontmatter('order:', '  - a.md', '  - b.md', 'kanbanOrder:', '  - b.md', '  - a.md')
    )
  })

  it('saves columns and keeps the other fields', async () => {
    const { app, file, readContent } = createVault('plan.project', withFrontmatter('zoom: 40'))

    await new ProjectRepository(app).setColumns(file, [{ id: 'todo', name: 'To Do', color: '#8b8b8b' }])

    assert.equal(
      readContent(),
      withFrontmatter('zoom: 40', 'columns:', '  - id: todo', '    name: To Do', '    color: "#8b8b8b"')
    )
  })

  it('keeps both changes when they are saved at the same time', async () => {
    const { app, file, readContent } = createVault('plan.project', withFrontmatter('zoom: 40'))
    const repository = new ProjectRepository(app)

    await Promise.all([repository.setColumns(file, []), repository.setKanbanOrder(file, ['a.md'])])

    assert.equal(readContent(), withFrontmatter('zoom: 40', 'columns: []', 'kanbanOrder:', '  - a.md'))
  })
})
