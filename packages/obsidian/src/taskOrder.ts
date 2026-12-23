/** Converts vault paths to paths relative to the project folder. Skips everything outside of it. */
export function toTaskOrder(paths: readonly string[], projectPath: string): string[] {
  const prefix = toPrefix(projectPath)
  return paths.filter((path) => path !== '/' && path.startsWith(prefix)).map((path) => path.slice(prefix.length))
}

/** The reverse of `toTaskOrder`. */
export function toVaultPaths(order: readonly string[], projectPath: string): string[] {
  const prefix = toPrefix(projectPath)
  return order.map((path) => prefix + path)
}

/** Items missing from the order keep their relative order and go last. */
export function sortByTaskOrder<T extends { path: string }>(
  items: readonly T[],
  order: readonly string[],
  projectPath: string
): T[] {
  const prefix = toPrefix(projectPath)
  const positions = new Map(order.map((path, index) => [prefix + path, index]))
  const positionOf = (item: T): number => positions.get(item.path) ?? order.length

  return items.toSorted((a, b) => positionOf(a) - positionOf(b))
}

export function isInFolder(path: string, folderPath: string): boolean {
  return path.startsWith(toPrefix(folderPath))
}

function toPrefix(projectPath: string): string {
  return projectPath === '' || projectPath === '/' ? '' : `${projectPath}/`
}
