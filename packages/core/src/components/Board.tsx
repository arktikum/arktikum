import { createKanban } from '@arktikum/kanban-core'
import { Kanban } from '@arktikum/kanban-react'
import { useMemo } from 'react'

import type { ProjectModel } from '../model.ts'
import type { GanttSettings } from '../settings.ts'
import type { BoardModel } from '../types/board.ts'
import type { GanttChartProps } from './GanttChart.tsx'

import { DEFAULT_SETTINGS } from '../settings.ts'
import { GanttChart } from './GanttChart.tsx'

export type BoardView = 'gantt' | 'kanban'

export interface BoardProps extends Omit<GanttChartProps, 'model' | 'settings'> {
  model: BoardModel
  view: BoardView
  settings?: GanttSettings
}

export function Board({ model, view, settings = DEFAULT_SETTINGS, ...ganttProps }: BoardProps) {
  const kanban = useMemo(() => {
    const controller = createKanban({ columns: model.columns })

    for (const task of model.tasks) {
      controller.addTask(task, task.columnId)
    }

    return controller
  }, [model])

  const ganttModel = useMemo(() => toGanttModel(model), [model])

  if (view === 'kanban') {
    return (
      <Kanban controller={kanban}>
        <Kanban.Board />
      </Kanban>
    )
  }

  return (
    <GanttChart
      model={ganttModel}
      settings={settings}
      {...ganttProps}
    />
  )
}

function toGanttModel(model: BoardModel): ProjectModel {
  return {
    id: model.name,
    name: model.name,
    start: model.start,
    end: model.end,
    tasks: model.tasks,
    dependencies: model.dependencies ?? [],
  }
}
