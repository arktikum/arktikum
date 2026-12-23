import { useEffect, useState } from 'react'

import type { GanttSettings } from '../settings.ts'
import type { BoardModel } from '../types/board.ts'
import type { BoardProps } from './Board.tsx'

import { Board } from './Board.tsx'

export interface BoardAppProps extends Omit<BoardProps, 'model' | 'settings'> {
  path: string | null
  settings: GanttSettings
  loadModel: (path: string) => Promise<BoardModel>
}

export function BoardApp({ path, settings, loadModel, ...boardProps }: BoardAppProps) {
  const [model, setModel] = useState<BoardModel | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Removes the previous board, because a board keeps its initial model.
    setModel(null)
    setError(null)
    if (path === null) {
      return
    }

    let cancelled = false
    loadModel(path)
      .then((nextModel) => {
        if (!cancelled) {
          setModel(nextModel)
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : String(reason))
        }
      })

    return () => {
      cancelled = true
    }
  }, [path, loadModel])

  if (path === null) {
    return <div className="gantt-view-empty">No project folder selected</div>
  }

  if (error !== null) {
    return <div className="gantt-view-error">{error}</div>
  }

  if (model === null) {
    return <div className="gantt-view-empty">Loading…</div>
  }

  return (
    <Board
      model={model}
      settings={settings}
      {...boardProps}
    />
  )
}
