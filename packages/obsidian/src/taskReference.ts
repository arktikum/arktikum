import type { App, TFile } from 'obsidian'

import { getLinkpath } from 'obsidian'

/** Finds the note behind a `[[link]]`. Returns null for plain names and for links that Obsidian can't resolve. */
export function findLinkedFile(app: App, reference: string, sourcePath: string): TFile | null {
  const linkPath = parseLinkPath(reference)
  return linkPath === undefined ? null : app.metadataCache.getFirstLinkpathDest(linkPath, sourcePath)
}

/** The lowercase task name in a plain reference or a `[[link]]`. */
export function getReferenceName(reference: string): string {
  const linkPath = parseLinkPath(reference)
  const name = linkPath?.split('/').pop()?.replace(/\.md$/i, '') ?? reference
  return name.trim().toLowerCase()
}

function parseLinkPath(reference: string): string | undefined {
  const linkText = /^\[\[([^[\]]+)\]\]$/.exec(reference.trim())?.[1]
  return linkText === undefined ? undefined : getLinkpath(linkText.split('|')[0] ?? '').trim()
}
