import { addTime } from '@arktikum/arktikum-core'

const MS_PER_DAY = 86_400_000

/** Formats a date for a note. Midnight is written as a day without a time. */
export function toDateText(date: Date): string {
  const [day = '', time = ''] = date.toISOString().split('T')
  if (date.getTime() % MS_PER_DAY === 0) {
    return day
  }
  return `${day}T${time.slice(0, date.getUTCSeconds() === 0 ? 5 : 8)}`
}

/** Moves a date by whole days. A date with a time is an exact moment, so it stays the same. */
export function shiftDay(text: string, days: number): string {
  const date = new Date(text)
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime())
  return isDay ? toDateText(addTime(date, days, 'd')) : text
}
