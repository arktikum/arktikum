/** Compares plain objects, arrays, dates and primitives by value. */
export function deepEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) {
    return true
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false
  }
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
  }
  if (Array.isArray(a) !== Array.isArray(b)) {
    return false
  }

  const entries = Object.entries(a)
  const other = new Map<string, unknown>(Object.entries(b))
  return (
    entries.length === other.size && entries.every(([key, value]) => other.has(key) && deepEqual(value, other.get(key)))
  )
}
