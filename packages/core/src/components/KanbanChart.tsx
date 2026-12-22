import { createKanban } from '@arktikum/kanban-core'
import { Kanban } from '@arktikum/kanban-react'
import { useMemo } from 'react'

import type { GanttSettings } from '../settings.ts'
import type { BoardModel } from '../types/board.ts'

export interface KanbanChartProps {
  model: BoardModel
  settings: GanttSettings
  gap?: number
  sidebarCollapsed?: boolean
  sidebarWidth?: number
  onSidebarWidthChange?: (width: number) => void
}

export function KanbanChart({
  model,
  settings,
  gap,
  sidebarCollapsed = false,
  sidebarWidth,
  onSidebarWidthChange,
}: KanbanChartProps) {
  const controller = useMemo(() => {
    const kanban = createKanban({ columns: model.columns })

    for (const task of model.tasks) {
      if (task.type === 'summary') {
        continue
      }
      kanban.addTask(task, task.columnId)
    }

    return kanban
  }, [model])

  const listWidth = sidebarWidth ?? settings.listWidth

  return (
    <Kanban
      controller={controller}
      sidebarCollapsible={false}
    >
      <Kanban.Container gap={gap}>
        {!sidebarCollapsed && (
          <Kanban.Sidebar
            width={listWidth}
            variant={'island'}
            onWidthChange={onSidebarWidthChange}
          />
        )}
        <Kanban.Board />
      </Kanban.Container>
    </Kanban>
  )
}
