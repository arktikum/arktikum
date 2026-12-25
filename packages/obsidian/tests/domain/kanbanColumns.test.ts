import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { addMissingColumns, COLUMN_COLORS } from '../../src/domain/kanbanColumns.ts'

describe('addMissingColumns', () => {
  it('gives every new column its own color until the palette runs out', () => {
    const ids = [...COLUMN_COLORS, 'extra'].map((_, index) => `column-${index}`)

    const colors = addMissingColumns([], ids).map((column) => column.color)

    assert.deepEqual(colors.slice(0, COLUMN_COLORS.length), COLUMN_COLORS)
    assert.equal(colors.at(-1), COLUMN_COLORS[0])
  })

  it('skips colors that are already used', () => {
    const columns = [{ id: 'todo', name: 'To Do', color: '#3B82F6' }]

    assert.equal(addMissingColumns(columns, ['qa'])[1]?.color, COLUMN_COLORS[1])
  })
})
