export const MS_PER_DAY = 86_400_000
const MS_PER_HOUR = 3_600_000
const MS_PER_MINUTE = 60_000

/**
 * Parses a frontmatter date value.
 *
 * Supports ISO strings, `today` / `now`, and relative values such as
 * `+7d`, `-2w`, `+1m`, `+8h`. Only `now` and hours have a time of day.
 */
export function parseDate(value: string, now = new Date()): Date {
  const text = value.trim().toLowerCase()

  if (text === 'today') {
    return getToday(now)
  }
  if (text === 'now') {
    return getMinuteStart(now)
  }

  const relative = /^([+-])\s*(\d+(?:\.\d+)?)\s*(d|w|m|h)$/.exec(text)
  if (relative) {
    const sign = relative[1] === '-' ? -1 : 1
    const unit = relative[3]!
    return addTime(unit === 'h' ? getMinuteStart(now) : getToday(now), Number(relative[2]) * sign, unit)
  }

  // Dates without a time are read as UTC, so a time without a time zone has to be too.
  const hasLocalTime = /^\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}(:\d{2})?$/.test(text)
  const date = new Date(hasLocalTime ? `${text}z` : value)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date "${value}"`)
  }
  return date
}

/** The user's current day at midnight UTC, like the other dates without a time. */
function getToday(now: Date): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
}

/** Dates are saved without seconds. */
function getMinuteStart(now: Date): Date {
  return new Date(Math.floor(now.getTime() / MS_PER_MINUTE) * MS_PER_MINUTE)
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
      result.setUTCMonth(result.getUTCMonth() + Math.round(amount))
      break
  }

  return result
}
