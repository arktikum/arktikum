import type { App } from 'obsidian'

import assert from 'node:assert/strict'
import { TFile, TFolder } from 'obsidian'
import { describe, it } from 'vitest'

import { TaskRepository } from '../../src/store/taskRepository.ts'
import { withFrontmatter } from '../mocks/vault.ts'

/** A vault with the folder `Work`. */
function createApp(notes: Record<string, string> = {}) {
  const contents = new Map(Object.entries(notes))
  const createFile = (path: string) =>
    Object.assign(new TFile(), { path, extension: 'md', basename: path.replace(/^.*\/|\.md$/g, '') })
  const getChildren = (prefix: string) => [...contents.keys()].filter((path) => path.startsWith(prefix)).map(createFile)

  const app = {
    vault: {
      getRoot: () => Object.assign(new TFolder(), { path: '/', children: getChildren('') }),
      getAbstractFileByPath: (path: string) => {
        if (path === 'Work') return Object.assign(new TFolder(), { path, children: getChildren('Work/') })
        return contents.has(path) ? createFile(path) : null
      },
      read: async ({ path }: TFile) => contents.get(path),
      create: async (path: string, content: string) => {
        assert.ok(!contents.has(path), 'File already exists')
        contents.set(path, content)
      },
    },
    fileManager: { trashFile: async ({ path }: TFile) => contents.delete(path) },
  } as unknown as App

  return { app, contents }
}

describe('TaskRepository.getNewTaskPath', () => {
  const getPath = (name: string, folder = 'Work', notes: string[] = []) => {
    const { app } = createApp(Object.fromEntries(notes.map((path) => [path, ''])))
    return new TaskRepository(app).getNewTaskPath(folder, name)
  }

  it('puts the note into the project folder', () => {
    assert.equal(getPath('Design review'), 'Work/Design review.md')
    assert.equal(getPath('Design review', ''), 'Design review.md')
  })

  it.each([
    ['Fix: A/B test #2 [urgent]', 'Work/Fix A B test 2 urgent.md'],
    ['../secret', 'Work/secret.md'],
    ['...', 'Work/Untitled.md'],
    ['Ревью 🎨', 'Work/Ревью 🎨.md'],
  ])('makes a file name from "%s"', (name, path) => {
    assert.equal(getPath(name), path)
  })

  it('limits the length of the file name', () => {
    assert.equal(getPath('я'.repeat(300)), `Work/${'я'.repeat(60)}.md`)
  })

  it('adds a number when there is such a note, even in other letter case', () => {
    assert.equal(getPath('Review', 'Work', ['Work/review.md', 'Work/Review 2.md']), 'Work/Review 3.md')
  })
})

describe('TaskRepository.addTask', () => {
  const dates = { startDate: new Date('2027-01-11'), endDate: new Date('2027-01-16') }

  it('creates a note with the last day and the column', async () => {
    const { app, contents } = createApp()

    await new TaskRepository(app).addTask({ id: 'Work/Review.md', name: 'Review', columnId: 'todo', ...dates })

    assert.equal(contents.get('Work/Review.md'), '---\ncategory: todo\nstart: 2027-01-11\nend: 2027-01-15\n---\n')
  })

  it('saves a name that differs from the file name, and no category for an unassigned task', async () => {
    const { app, contents } = createApp()

    await new TaskRepository(app).addTask({ id: 'Work/A B.md', name: 'A/B', columnId: 'unassigned', ...dates })

    assert.equal(contents.get('Work/A B.md'), '---\nname: A/B\nstart: 2027-01-11\nend: 2027-01-15\n---\n')
  })
})

describe('TaskRepository.removeTask', () => {
  const path = 'Work/Review.md'
  const content = withFrontmatter('start: 2027-01-11', 'tags: [design]')

  it('brings back the whole note, even in a new view of the project', async () => {
    const { app, contents } = createApp({ [path]: content })
    const removedNotes = new Map<string, string>()

    await new TaskRepository(app, undefined, removedNotes).removeTask(path)
    assert.equal(contents.has(path), false)

    await new TaskRepository(app, undefined, removedNotes).addTask({ id: path, name: 'Review' })
    assert.equal(contents.get(path), content)
  })

  it('does not give the path of a removed note to a new task', async () => {
    const repository = new TaskRepository(createApp({ [path]: content }).app)

    await repository.removeTask(path)

    assert.equal(repository.getNewTaskPath('Work', 'Review'), 'Work/Review 2.md')
  })
})
