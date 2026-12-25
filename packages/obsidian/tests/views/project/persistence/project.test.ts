import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { DEFAULT_COLUMNS } from '../../../../src/domain/kanbanColumns.ts'
import { parseGanttFileMeta, stringifyGanttFileMeta } from '../../../../src/views/project/persistence/project.ts'
import { withFrontmatter } from '../../../mocks/vault.ts'

describe('parseGanttFileMeta', () => {
  it('reads what a new project file contains', () => {
    const meta = parseGanttFileMeta(stringifyGanttFileMeta({ folder: 'Work: 2026', columns: DEFAULT_COLUMNS }))

    assert.equal(meta.folder, 'Work: 2026')
    assert.deepEqual(meta.columns, DEFAULT_COLUMNS)
  })

  it('has no columns when the file does not list them', () => {
    assert.equal(parseGanttFileMeta(withFrontmatter('zoom: 40')).columns, undefined)
  })

  it('fills in a missing name and color', () => {
    const meta = parseGanttFileMeta(withFrontmatter('columns:', '  - id: code-review'))

    assert.deepEqual(meta.columns, [{ id: 'code-review', name: 'Code Review', color: '#3b82f6' }])
  })

  it('skips columns with a missing, repeated or reserved id', () => {
    const meta = parseGanttFileMeta(
      withFrontmatter('columns:', '  - id: todo', '  - name: No id', '  - id: todo', '  - id: unassigned')
    )

    assert.deepEqual(
      meta.columns?.map((column) => column.id),
      ['todo']
    )
  })
})
