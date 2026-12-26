import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { parseDependencies, updateDependencies } from '../../../src/persistence/parse/dependency.ts'

describe('parseDependencies', () => {
  it.each([
    ['FINISHTOSTART', 'FS'],
    ['STARTTOSTART', 'SS'],
    ['FINISHTOFINISH', 'FF'],
    ['starttofinish', 'SF'],
    ['unknown', 'FS'],
    [undefined, 'FS'],
  ])('reads the TaskNotes type %s as %s', (reltype, type) => {
    assert.deepEqual(parseDependencies([{ uid: '[[Design]]', reltype }]), [{ name: '[[Design]]', type, lag: 0 }])
  })

  it.each([
    ['[[Work/Design|the design]]', '[[Work/Design|the design]]'],
    ['Work/Design.md', '[[Work/Design]]'],
    ['[Design](Work/My%20design.md)', '[[Work/My design]]'],
  ])('reads the TaskNotes reference %s', (uid, name) => {
    assert.equal(parseDependencies([{ uid }])[0]?.name, name)
  })

  it('reads different formats in one list', () => {
    const names = parseDependencies(['Design [SS]', [['Build']], { uid: 'Test' }, null, '', {}]).map(({ name }) => name)

    assert.deepEqual(names, ['Design', '[[Build]]', '[[Test]]'])
  })
})

describe('updateDependencies', () => {
  it('does not change the saved items', () => {
    const saved = [{ uid: 'Design', reltype: 'FINISHTOSTART' }]

    updateDependencies(saved, [{ name: '[[Design]]', type: 'SS', lag: 0 }], 'blockedBy')

    assert.deepEqual(saved, [{ uid: 'Design', reltype: 'FINISHTOSTART' }])
  })

  it('writes text to a list of texts', () => {
    const dependencies = [...parseDependencies(['Design']), { name: '[[Build]]', type: 'SS' as const, lag: 0 }]

    assert.deepEqual(updateDependencies(['Design'], dependencies, 'depends'), ['Design', '[[Build]] [SS]'])
  })
})
