import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { parseFrontmatter, updateFrontmatter } from '../../../src/persistence/parse/frontmatter.ts'
import { createVault, withFrontmatter } from '../../mocks/vault.ts'

describe('parseFrontmatter', () => {
  it('reads values', () => {
    const content = withFrontmatter('name: Design', 'progress: 50')

    assert.deepEqual(parseFrontmatter(content), { name: 'Design', progress: 50 })
  })

  it('returns null when there is no frontmatter', () => {
    assert.equal(parseFrontmatter('Some text'), null)
  })
})

describe.each(['task.md', 'project.gantt'])('updateFrontmatter in %s', (fileName) => {
  it('changes only the given key', async () => {
    const { app, file, readContent } = createVault(fileName, withFrontmatter('zoom: 40', 'author: Ann'))

    await updateFrontmatter(app, file, { zoom: 50 })

    assert.equal(readContent(), withFrontmatter('zoom: 50', 'author: Ann'))
  })

  it('deletes a key when its value is undefined', async () => {
    const { app, file, readContent } = createVault(fileName, withFrontmatter('zoom: 40', 'author: Ann'))

    await updateFrontmatter(app, file, { zoom: undefined })

    assert.equal(readContent(), withFrontmatter('author: Ann'))
  })

  it('changes nothing when the update is null', async () => {
    const { app, file, readContent } = createVault(fileName, withFrontmatter('zoom: 40'))

    await updateFrontmatter(app, file, null)

    assert.equal(readContent(), withFrontmatter('zoom: 40'))
  })
})
