import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it, vi } from 'vitest'

import { DelayedSaver } from '../../src/store/delayedSaver.ts'

describe('DelayedSaver', () => {
  let saved: [string, number][] = []
  let saver: DelayedSaver<string, number>

  beforeEach(() => {
    vi.stubGlobal('window', globalThis)
    vi.useFakeTimers()
    saved = []
    saver = new DelayedSaver((key, value) => saved.push([key, value]), 100)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('saves only the last value of each key', () => {
    saver.schedule('a', 1)
    saver.schedule('b', 5)
    saver.schedule('a', 2)
    assert.deepEqual(saved, [])

    vi.advanceTimersByTime(100)

    assert.deepEqual(saved.sort(), [
      ['a', 2],
      ['b', 5],
    ])
  })

  it('saves pending values at once on flush and does not save them again', () => {
    saver.schedule('a', 1)

    saver.flush()
    vi.advanceTimersByTime(100)

    assert.deepEqual(saved, [['a', 1]])
  })
})
