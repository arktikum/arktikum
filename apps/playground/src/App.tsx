import type { GanttChartHandle } from '@arktikum/arktikum-core'
import type { BoardView } from '@arktikum/arktikum-core/board'

import { Board } from '@arktikum/arktikum-core/board'
import {
  Body,
  Button,
  Favicon,
  FloatingToolbar,
  FloatingToolbarSection,
  Header,
  Layout,
  Switcher,
  SwitcherItem,
} from '@arktikum/site-components'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { generateBoardData } from './data/boardData.ts'

import '@arktikum/gantt-react/styles.css'
import '@arktikum/kanban-react/styles.css'
import '@arktikum/site-components/styles.css'

const MIN_ZOOM = 5
const MAX_ZOOM = 200

export function App() {
  const [view, setView] = useState<BoardView>('gantt')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [chartHandle, setChartHandle] = useState<GanttChartHandle | null>(null)
  const model = useMemo(() => generateBoardData(), [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  const handleViewChange = useCallback((value: string) => {
    setView(value === 'kanban' ? 'kanban' : 'gantt')
  }, [])

  const handleChartReady = useCallback((handle: GanttChartHandle | null) => {
    setChartHandle(handle)
  }, [])

  const zoomBy = useCallback(
    (factor: number) => {
      if (!chartHandle) {
        return
      }

      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(chartHandle.getZoom() * factor)))
      chartHandle.setZoom(next)
    },
    [chartHandle]
  )

  const zoomIn = useCallback(() => zoomBy(1.25), [zoomBy])
  const zoomOut = useCallback(() => zoomBy(0.8), [zoomBy])
  const goToToday = useCallback(() => chartHandle?.scrollToToday(), [chartHandle])

  return (
    <Layout>
      <Favicon />
      <Header
        title="Arktikum"
        toolbar={
          <>
            <Switcher
              value={view}
              onValueChange={handleViewChange}
            >
              <SwitcherItem value="gantt">Gantt</SwitcherItem>
              <SwitcherItem value="kanban">Kanban</SwitcherItem>
            </Switcher>
            {view === 'gantt' && (
              <>
                <Button
                  variant="icon"
                  onClick={zoomOut}
                  title="Zoom out"
                >
                  −
                </Button>
                <Button
                  variant="icon"
                  onClick={zoomIn}
                  title="Zoom in"
                >
                  +
                </Button>
                <Button
                  variant="icon"
                  className="headerAction"
                  onClick={goToToday}
                  title="Scroll to today"
                >
                  Today
                </Button>
              </>
            )}
          </>
        }
      />
      <Body>
        <Board
          model={model}
          view={view}
          onReady={handleChartReady}
        />
        <FloatingToolbar>
          <FloatingToolbarSection>
            <Button onClick={toggleTheme}>{theme === 'light' ? 'Dark' : 'Light'}</Button>
          </FloatingToolbarSection>
        </FloatingToolbar>
      </Body>
    </Layout>
  )
}
