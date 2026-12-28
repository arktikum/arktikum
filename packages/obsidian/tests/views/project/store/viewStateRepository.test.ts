import type { App, WorkspaceLeaf } from 'obsidian'

import assert from 'node:assert/strict'
import { TFile } from 'obsidian'
import { describe, it } from 'vitest'

import { ViewStateRepository } from '../../../../src/views/project/store/viewStateRepository.ts'

function createApp(): App {
  const storage = new Map<string, string>()
  return {
    loadLocalStorage: (key: string) => JSON.parse(storage.get(key) ?? 'null') as unknown,
    saveLocalStorage: (key: string, data: unknown) => storage.set(key, JSON.stringify(data)),
  } as unknown as App
}

const createLeaf = (): WorkspaceLeaf => ({}) as WorkspaceLeaf
const createFile = (path: string): TFile => Object.assign(new TFile(), { path })

describe('ViewStateRepository', () => {
  it('restores the state in the same tab and keeps earlier changes', () => {
    const repository = new ViewStateRepository(createApp())
    const [leaf, file] = [createLeaf(), createFile('Work.project')]

    repository.updateState(leaf, file, { view: 'kanban' })
    repository.updateState(leaf, file, { zoom: 50 })

    assert.equal(repository.getState(leaf, file).view, 'kanban')
    assert.equal(repository.getState(leaf, file).zoom, 50)
  })

  it('keeps the state of two tabs with the same project apart', () => {
    const repository = new ViewStateRepository(createApp())
    const [first, second, file] = [createLeaf(), createLeaf(), createFile('Work.project')]
    repository.getState(first, file)

    repository.updateState(second, file, { view: 'kanban' })

    assert.equal(repository.getState(first, file).view, undefined)
    assert.equal(repository.getState(second, file).view, 'kanban')
  })

  it('uses the latest state of the project in a new tab and after a restart', () => {
    const app = createApp()
    const file = createFile('Work.project')
    const repository = new ViewStateRepository(app)
    repository.updateState(createLeaf(), file, { view: 'kanban', unit: 'week' })

    for (const current of [repository, new ViewStateRepository(app)]) {
      const state = current.getState(createLeaf(), file)
      assert.equal(state.view, 'kanban')
      assert.equal(state.unit, 'week')
    }
  })

  it('restores the calendar after a restart, but not its date and hidden columns', () => {
    const app = createApp()
    const file = createFile('Work.project')
    const state = {
      view: 'calendar',
      calendarView: 'week',
      calendarDate: '2027-01-11',
      hiddenColumnIds: ['done'],
    } as const
    const repository = new ViewStateRepository(app)
    const leaf = createLeaf()
    repository.updateState(leaf, file, state)

    const { view, calendarView, calendarDate, hiddenColumnIds } = new ViewStateRepository(app).getState(leaf, file)

    assert.equal(repository.getState(leaf, file).calendarDate, '2027-01-11')
    assert.deepEqual([view, calendarView, calendarDate, hiddenColumnIds], ['calendar', 'week', undefined, undefined])
  })

  it('follows a renamed file or folder', () => {
    const repository = new ViewStateRepository(createApp())
    repository.updateState(createLeaf(), createFile('Work/Plan.project'), { zoom: 50 })
    repository.updateState(createLeaf(), createFile('Workshop/Plan.project'), { zoom: 60 })

    repository.handleRename('Work', 'Job')
    repository.handleRename('Job/Plan.project', 'Job/New.project')

    assert.equal(repository.getState(createLeaf(), createFile('Job/New.project')).zoom, 50)
    assert.equal(repository.getState(createLeaf(), createFile('Work/Plan.project')).zoom, undefined)
    assert.equal(repository.getState(createLeaf(), createFile('Workshop/Plan.project')).zoom, 60)
  })

  it('forgets a deleted file', () => {
    const repository = new ViewStateRepository(createApp())
    repository.updateState(createLeaf(), createFile('Work.project'), { zoom: 50 })

    repository.handleDelete('Work.project')

    assert.equal(repository.getState(createLeaf(), createFile('Work.project')).zoom, undefined)
  })
})
