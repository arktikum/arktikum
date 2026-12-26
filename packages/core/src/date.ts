export const MS_PER_DAY = 86_400_000
const MS_PER_HOUR = 3_600_000

/**
 * Parses a frontmatter date value.
 *
 * Supports ISO strings, `today` / `now`, and relative values such as
 * `+7d`, `-2w`, `+1m`, `+8h`.
 */
export function parseDate(value: string, now = new Date()): Date {
  const text = value.trim().toLowerCase()

  if (text === 'today' || text === 'now') {
    return new Date(now)
  }

  const relative = /^([+-])\s*(\d+(?:\.\d+)?)\s*(d|w|m|h)$/.exec(text)
  if (relative) {
    const sign = relative[1] === '-' ? -1 : 1
    return addTime(now, Number(relative[2]) * sign, relative[3]!)
  }

  // Dates without a time are read as UTC, so a time without a time zone has to be too.
  const hasLocalTime = /^\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}(:\d{2})?$/.test(text)
  const date = new Date(hasLocalTime ? `${text}z` : value)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date "${value}"`)
  }
  return date
}

export function addTime(date: Date, amount: number, unit: string): Date {
  const result = new Date(date)

  switch (unit) {
    case 'h':
      result.setTime(result.getTime() + amount * MS_PER_HOUR)
      break
    case 'd':
      result.setTime(result.getTime() + amount * MS_PER_DAY)
      break
    case 'w':
      result.setTime(result.getTime() + amount * 7 * MS_PER_DAY)
      break
    case 'm':
      result.setMonth(result.getMonth() + Math.round(amount))
      break
  }

  return result
}
