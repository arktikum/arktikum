import type { DependencyType, IDependency, TaskId, TimeScaleUnit } from '@arktikum/gantt-core'

import { useEffect, useState } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { TaskMoveHandler } from '../taskMoves.ts'
import type { GanttChartHandle } from './GanttChart.tsx'

import { GanttChart } from './GanttChart.tsx'

export interface GanttChartAppProps {
  path: string | null
  settings: GanttSettings
  loadModel: (path: string) => Promise<ProjectModel>
  onReady?: (handle: GanttChartHandle | null) => void
  onTaskDatesChange?: (taskId: TaskId, startDate: Date, endDate: Date) => void
  onConnectionCreated?: (predecessorId: TaskId, successorId: TaskId, type: DependencyType) => void
  onDependenciesRemoved?: (dependencies: readonly IDependency[]) => void
  onTaskMoved?: TaskMoveHandler
  unit?: TimeScaleUnit
  zoom?: number
}

export function GanttChartApp({ path, settings, loadModel, ...chartProps }: GanttChartAppProps) {
  const [model, setModel] = useState<ProjectModel | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (path === null) {
      setModel(null)
      setError(null)
      return
    }

    let cancelled = false
    loadModel(path)
      .then((nextModel) => {
        if (!cancelled) {
          setModel(nextModel)
          setError(null)
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setModel(null)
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
    <GanttChart
      model={model}
      settings={settings}
      {...chartProps}
    />
  )
}
