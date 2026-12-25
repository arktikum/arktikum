import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { sortByTaskOrder, toTaskOrder, toVaultPaths } from '../../../src/views/project/taskOrder.ts'

describe('toTaskOrder', () => {
  it('makes paths relative to the project folder', () => {
    const paths = ['Work', 'Work/Design', 'Work/Design/Mockups.md']

    assert.deepEqual(toTaskOrder(paths, 'Work'), ['Design', 'Design/Mockups.md'])
  })

  it('works when the project is the whole vault', () => {
    assert.deepEqual(toTaskOrder(['/', 'Design', 'Plan.md'], ''), ['Design', 'Plan.md'])
  })
})

describe('toVaultPaths', () => {
  it('restores the paths saved by toTaskOrder', () => {
    const paths = ['Work/Plan.md', 'Work/Design/Mockups.md']

    assert.deepEqual(toVaultPaths(toTaskOrder(paths, 'Work'), 'Work'), paths)
  })
})

describe('sortByTaskOrder', () => {
  const a = { path: 'Work/a.md' }
  const b = { path: 'Work/b.md' }
  const c = { path: 'Work/c.md' }

  it('restores the saved order', () => {
    assert.deepEqual(sortByTaskOrder([a, b, c], ['c.md', 'a.md', 'b.md'], 'Work'), [c, a, b])
  })

  it('puts new files last', () => {
    assert.deepEqual(sortByTaskOrder([a, b, c], ['c.md'], 'Work'), [c, a, b])
  })

  it('ignores deleted files', () => {
    assert.deepEqual(sortByTaskOrder([a, b], ['deleted.md', 'b.md', 'a.md'], 'Work'), [b, a])
  })
})
