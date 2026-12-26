const SECONDS_PER_DAY = 86_400

/** Units from the largest to the smallest, with their ISO 8601 notation. */
const UNITS = [
  { seconds: SECONDS_PER_DAY, prefix: 'P', suffix: 'D' },
  { seconds: 3600, prefix: 'PT', suffix: 'H' },
  { seconds: 60, prefix: 'PT', suffix: 'M' },
  { seconds: 1, prefix: 'PT', suffix: 'S' },
]

/** Reads an ISO 8601 duration such as `P1W`, `P2D` or `-PT4H` as days. Months and years have no fixed length. */
export function parseDuration(value: string): number | undefined {
  const match = /^([+-])?P(?=.)(?:(\d+)W)?(?:(\d+)D)?(?:T(?=.)(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i.exec(value)
  if (!match) {
    return undefined
  }
  const [weeks, days, hours, minutes, seconds] = match.slice(2).map((part) => Number(part ?? 0)) as [
    number,
    number,
    number,
    number,
    number,
  ]
  const total = (weeks * 7 + days) * SECONDS_PER_DAY + hours * 3600 + minutes * 60 + seconds
  return (match[1] === '-' ? -total : total) / SECONDS_PER_DAY
}

export function formatDuration(days: number): string {
  const total = Math.round(Math.abs(days) * SECONDS_PER_DAY)
  const { seconds, prefix, suffix } = UNITS.find((unit) => total % unit.seconds === 0)!
  return `${days < 0 ? '-' : ''}${prefix}${total / seconds}${suffix}`
}
