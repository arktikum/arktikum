import type { CategoryId } from '@arktikum/calendar-core'
import type { EventEditorProps } from '@arktikum/calendar-react'
import type { FormEvent } from 'react'

import { DatesField, useCalendar, useCategories, useInteractionContext } from '@arktikum/calendar-react'
import { Button, Select } from '@arktikum/components-react'
import { useEffect, useRef } from 'react'

/** Has only the fields that a task can save. The name of an existing task is the name of its note. */
export function TaskEditor({ draft: { event, occurrence } }: EventEditorProps) {
  const calendar = useCalendar()
  const columns = useCategories()
  const { saveDraft } = useInteractionContext()
  const nameRef = useRef<HTMLInputElement>(null)

  useEffect(() => nameRef.current?.focus({ preventScroll: true }), [])

  const handleSubmit = (submitEvent: FormEvent) => {
    submitEvent.preventDefault()
    saveDraft()
  }

  return (
    <form
      className="arktikum-task-editor"
      onSubmit={handleSubmit}
    >
      {occurrence ? (
        <div className="arktikum-task-editor-title">{event.name}</div>
      ) : (
        <input
          ref={nameRef}
          type="text"
          className="arktikum-task-editor-name"
          placeholder="Task name"
          aria-label="Task name"
          // The task gets its own note, so the name can't be blank.
          pattern=".*\S.*"
          required
          value={event.name}
          onChange={({ target }) => calendar.updateDraft({ name: target.value })}
        />
      )}

      <DatesField
        dates={event}
        resizable={event.resizable}
        onChange={(dates) => calendar.updateDraft(dates)}
      />

      <label>
        <span>Column</span>
        <Select
          width="fullWidth"
          value={event.categoryId}
          onChange={({ target }) => calendar.updateDraft({ categoryId: target.value as CategoryId })}
        >
          {columns.map(({ id, title }) => (
            <option
              key={id}
              value={id}
            >
              {title}
            </option>
          ))}
        </Select>
      </label>

      <div className="arktikum-task-editor-footer">
        <Button onClick={() => calendar.discardDraft()}>Cancel</Button>
        <Button
          type="submit"
          className="arktikum-task-editor-save"
        >
          Save
        </Button>
      </div>
    </form>
  )
}
