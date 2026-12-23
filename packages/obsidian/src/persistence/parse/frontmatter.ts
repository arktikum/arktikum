import { type App, parseYaml, stringifyYaml, TFile } from 'obsidian'

import { asRecord, isRecord } from './primitives.ts'

export async function updateFrontmatter(app: App, file: TFile, newValues: Record<string, unknown> | null): Promise<void> {
  await updateFrontmatterFromState(app, file, (_frontmatter) => newValues)
}

export async function updateFrontmatterFromState(
  app: App,
  file: TFile,
  mutate: (current: Record<string, unknown>) => Record<string, unknown> | null
): Promise<void> {
  if (file.extension === 'md') {
    await updateFrontmatterFromStateMd(app, file, mutate)
  } else {
    await updateFrontmatterFromStateAny(app, file, mutate)
  }
}

async function updateFrontmatterFromStateMd(
  app: App,
  file: TFile,
  mutate: (current: Record<string, unknown>) => Record<string, unknown> | null
): Promise<void> {
  await app.fileManager.processFrontMatter(file, (frontmatter: unknown) => {
    if (!isRecord(frontmatter)) {
      throw new Error('File frontmatter is undefined')
    }

    const newValues = mutate(frontmatter)
    if (newValues == null) {
      return
    }

    for (const prop in newValues) {
      const value = newValues[prop]
      if (value === undefined || (value instanceof Array && value.length === 0)) {
        delete frontmatter[prop]
        continue
      }
      frontmatter[prop] = value
    }
  })
}

async function updateFrontmatterFromStateAny(
  app: App,
  file: TFile,
  mutate: (current: Record<string, unknown>) => Record<string, unknown> | null
): Promise<void> {
  // `process` is atomic. With separate read and write, updates made at the same time would overwrite each other.
  await app.vault.process(file, (content) => {
    const { body, frontmatter, hasFrontmatter } = splitFrontmatter(content)
    const parsed = hasFrontmatter ? (asRecord(parseYaml(frontmatter)) ?? {}) : {}
    const newValue = mutate(parsed)
    if (newValue == null) {
      return content
    }

    for (const [key, value] of Object.entries(newValue)) {
      if (value === undefined) {
        delete parsed[key]
      } else {
        parsed[key] = value
      }
    }

    const yaml = stringifyYaml(parsed).trim()
    return `---\n${yaml}\n---\n${body}`
  })
}

function splitFrontmatter(content: string): { body: string; frontmatter: string; hasFrontmatter: boolean } {
  if (!/^---\r?\n/.test(content)) {
    return { body: content, frontmatter: '', hasFrontmatter: false }
  }

  const firstLineEnd = content.indexOf('\n')
  const closingStart = content.indexOf('\n---', 3)
  if (closingStart === -1) {
    return { body: content, frontmatter: '', hasFrontmatter: false }
  }

  const frontmatter = content.slice(firstLineEnd + 1, closingStart).trim()
  const closingEnd = content.indexOf('\n', closingStart + 1)
  const body = closingEnd === -1 ? '' : content.slice(closingEnd + 1)

  return { body, frontmatter, hasFrontmatter: true }
}

export function parseFrontmatter(content: string): Record<string, unknown> | null {
  const yaml = extractFrontmatter(content)
  if (yaml === null) {
    return null
  }

  const parsed = parseYaml(yaml)
  if (!parsed || typeof parsed !== 'object') {
    return null
  }

  return asRecord(parsed) ?? null
}

export function extractFrontmatter(content: string): string | null {
  if (!/^---\r?\n/.test(content)) {
    return null
  }

  const end = content.indexOf('\n---', 3)
  if (end === -1) {
    return null
  }

  return content.slice(content.indexOf('\n') + 1, end).trim()
}
