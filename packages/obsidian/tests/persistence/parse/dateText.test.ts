import { parseDate } from '@arktikum/arktikum-core'
import assert from 'node:assert/strict'
import { describe, it } from 'vitest'

import { toDateText } from '../../../src/persistence/parse/dateText.ts'

describe('toDateText', () => {
  it.each(['2026-12-01', '2026-12-01T09:00', '2026-12-01T09:30:15', '1969-12-31'])(
    'writes %s as it is read',
    (text) => {
      assert.equal(toDateText(parseDate(text)), text)
    }
  )
})

describe('parseDate with a relative date', () => {
  const now = new Date(2026, 11, 24, 17, 41, 23, 456)
  const minute = new Date(2026, 11, 24, 17, 41)

  it.each([
    ['today', '2026-12-24'],
    ['+3d', '2026-12-27'],
    ['-1w', '2026-12-17'],
    ['+1m', '2027-01-24'],
  ])('reads %s as a whole day', (text, day) => {
    assert.deepEqual(parseDate(text, now), new Date(day))
  })

  it('keeps the time of now and hours', () => {
    assert.deepEqual(parseDate('now', now), minute)
    assert.deepEqual(parseDate('+8h', now), new Date(minute.getTime() + 8 * 3_600_000))
  })
})
