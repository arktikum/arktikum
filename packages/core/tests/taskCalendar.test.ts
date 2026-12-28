import type { CalendarController } from '@arktikum/calendar-core'

import { createCalendar, toDateString } from '@arktikum/calendar-core'
import assert from 'node:assert/strict'
import { afterEach, describe, it } from 'vitest'

import type { BoardTaskInput } from '../src/types/board.ts'

import { getTaskDates, toCalendarEvents } from '../src/taskCalendar.ts'

function createTaskCalendar(tasks: BoardTaskInput[]): CalendarController {
  return createCalendar({ events: toCalendarEvents(tasks), date: '2027-01-11' })
}

function getEvent(calendar: CalendarController, id = 'a') {
  const event = calendar.getEvent(id)
  assert.ok(event)
  return event
}

function getDates(calendar: CalendarController, id = 'a'): string[] {
  const { startDate, endDate } = getTaskDates(getEvent(calendar, id))
  return [startDate.toISOString(), endDate.toISOString()].map((text) => text.slice(0, 16))
}

const initialTimeZone = process.env.TZ

describe.each(['America/New_York', 'UTC', 'Europe/Berlin', 'Asia/Kolkata', 'Pacific/Auckland'])(
  'task dates in %s',
  (timeZone) => {
    // Set before every date of the test is created.
    const useTimeZone = () => (process.env.TZ = timeZone)

    afterEach(() => {
      if (initialTimeZone === undefined) delete process.env.TZ
      else process.env.TZ = initialTimeZone
    })

    it('shows the days of the note', () => {
      useTimeZone()
      const task = { id: 'a', name: 'a', startDate: new Date('2027-01-11'), endDate: new Date('2027-01-16') }
      const calendar = createTaskCalendar([task])
      const { startDate, endDate, allDay } = getEvent(calendar)

      assert.equal(allDay, true)
      assert.deepEqual([startDate, endDate].map(toDateString), ['2027-01-11', '2027-01-16'])
      assert.deepEqual(getDates(calendar), ['2027-01-11T00:00', '2027-01-16T00:00'])
    })

    it('shows the time of the note', () => {
      useTimeZone()
      const task = { id: 'a', name: 'a', startDate: '2027-01-11T09:00Z', endDate: '2027-01-11T10:30Z' }
      const calendar = createTaskCalendar([task])
      const { startDate, allDay } = getEvent(calendar)

      assert.equal(allDay, false)
      assert.equal(startDate.getHours(), 9)
      assert.deepEqual(getDates(calendar), ['2027-01-11T09:00', '2027-01-11T10:30'])
    })

    it('keeps whole days when a task is moved over a clock change', () => {
      useTimeZone()
      const task = { id: 'a', name: 'a', startDate: new Date('2027-03-01'), endDate: new Date('2027-03-03') }
      const calendar = createTaskCalendar([task])

      calendar.updateEvent('a', { startDate: '2027-03-27', endDate: '2027-04-05' })

      assert.deepEqual(getDates(calendar), ['2027-03-27T00:00', '2027-04-05T00:00'])
    })
  }
)

describe('toCalendarEvents', () => {
  const startDate = new Date('2027-01-11')

  it('leaves out groups and tasks without dates', () => {
    const calendar = createTaskCalendar([
      { id: 'group', name: 'Group', type: 'summary' },
      { id: 'undated', name: 'Undated', startDate, undated: true },
      { id: 'a', name: 'A', startDate },
    ])

    assert.deepEqual(
      calendar.getEvents().map(({ id }) => id),
      ['a']
    )
    assert.deepEqual(getDates(calendar), ['2027-01-11T00:00', '2027-01-12T00:00'])
  })
})

describe('milestones', () => {
  const milestone = { id: 'a', name: 'A', type: 'milestone', startDate: new Date('2027-01-11') } as const

  it('have a fixed length', () => {
    assert.equal(getEvent(createTaskCalendar([milestone])).resizable, false)
  })

  it('end when they start', () => {
    const calendar = createTaskCalendar([milestone])

    calendar.updateEvent('a', { startDate: '2027-01-14', endDate: '2027-01-15' })

    assert.deepEqual(getDates(calendar), ['2027-01-14T00:00', '2027-01-14T00:00'])
  })
})
