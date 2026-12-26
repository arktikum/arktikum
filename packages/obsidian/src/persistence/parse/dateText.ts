import { addTime } from '@arktikum/arktikum-core'

const MS_PER_DAY = 86_400_000

/**
 * Formats a dragged date for a note. Dragging doesn't snap to days, so this returns the nearest one. The time of the
 * date saved before stays the same.
 */
export function toDateText(date: Date, savedText = ''): string {
  const time = /^\d{4}-\d{2}-\d{2}([T ](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?)$/i.exec(savedText)?.[1] ?? ''
  const timeOfDay = time === '' ? 0 : Date.parse(`1970-01-01T${time.slice(1)}Z`)
  const day = Math.round((date.getTime() - timeOfDay) / MS_PER_DAY)
  return `${new Date(day * MS_PER_DAY).toISOString().slice(0, 10)}${time}`
}

/** Moves a date by whole days. A date with a time is an exact moment, so it stays the same. */
export function shiftDay(text: string, days: number): string {
  const date = new Date(text)
  const isDay = /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(date.getTime())
  return isDay ? toDateText(addTime(date, days, 'd')) : text
}
