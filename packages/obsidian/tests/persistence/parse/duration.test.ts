import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { formatDuration, parseDuration } from '../../../src/persistence/parse/duration.ts'

describe('parseDuration', () => {
  it.each([
    ['P2D', 2],
    ['P1W', 7],
    ['PT12H', 0.5],
    ['-P1DT12H', -1.5],
    ['P1M', undefined],
    ['P', undefined],
    ['PT', undefined],
    ['2 days', undefined],
  ])('reads %s as %s days', (text, days) => {
    assert.equal(parseDuration(text), days)
  })
})

describe('formatDuration', () => {
  it.each(['P2D', '-P1D', 'PT4H', 'PT20M', 'PT5S'])('writes %s back', (text) => {
    assert.equal(formatDuration(parseDuration(text) ?? 0), text)
  })
})
