import type { App } from 'obsidian'

import { TFile } from 'obsidian'
import { parse, stringify } from 'yaml'

const BODY = 'Some text\n'

export function withFrontmatter(...lines: string[]): string {
  return `---\n${lines.join('\n')}\n---\n${BODY}`
}

/** An in-memory vault with a single file. */
export function createVault(fileName: string, initialContent: string) {
  let content = initialContent

  const file = Object.assign(new TFile(), { path: fileName, extension: fileName.split('.').pop() })

  const app = {
    vault: {
      getAbstractFileByPath: (path: string) => (path === fileName ? file : null),
      read: async () => content,
      process: async (_file: TFile, update: (content: string) => string) => {
        content = update(content)
        return content
      },
    },
    metadataCache: { getFirstLinkpathDest: () => null },
    fileManager: {
      processFrontMatter: async (_file: TFile, update: (frontmatter: unknown) => void) => {
        const [, yaml = '', body = ''] = content.split('---\n')
        const frontmatter: unknown = parse(yaml)
        update(frontmatter)
        content = `---\n${stringify(frontmatter)}---\n${body}`
      },
    },
  } as unknown as App

  return { app, file, readContent: () => content }
}
