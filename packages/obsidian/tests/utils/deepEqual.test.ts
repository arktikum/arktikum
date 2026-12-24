import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { deepEqual } from '../../src/utils/deepEqual.ts'

describe('deepEqual', () => {
  it.each([
    [1, 1],
    [null, null],
    [new Date(5), new Date(5)],
    [
      { a: [1, { b: 2 }], c: 3 },
      { c: 3, a: [1, { b: 2 }] },
    ],
  ])('%j equals %j', (a, b) => {
    assert.equal(deepEqual(a, b), true)
  })

  it.each([
    [1, '1'],
    [null, {}],
    [[], {}],
    [new Date(5), new Date(6)],
    [new Date(5), {}],
    [
      [1, 2],
      [2, 1],
    ],
    [{ a: 1 }, { a: 1, b: 2 }],
    [{ a: undefined }, { b: undefined }],
  ])('%j does not equal %j', (a, b) => {
    assert.equal(deepEqual(a, b), false)
  })
})
