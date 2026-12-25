import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { getTagColor, TAG_COLORS } from '../../src/domain/tags.ts'

describe('getTagColor', () => {
  it('always gives a tag the same color', () => {
    assert.equal(getTagColor('frontend'), '#a855f7')
    assert.equal(getTagColor('bug'), '#ef4444')
    assert.equal(getTagColor('Frontend'), getTagColor('frontend'))
  })

  it('uses the whole palette', () => {
    const colors = new Set(Array.from({ length: 200 }, (_, index) => getTagColor(`tag-${index}`)))

    assert.equal(colors.size, TAG_COLORS.length)
  })
})
