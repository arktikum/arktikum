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

export function App() {
  const [view, setView] = useState<BoardView>('gantt')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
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

  return (
    <Layout>
      <Favicon />
      <Header
        title="Arktikum"
        toolbar={
          <Switcher
            value={view}
            onValueChange={handleViewChange}
          >
            <SwitcherItem value="gantt">Gantt</SwitcherItem>
            <SwitcherItem value="kanban">Kanban</SwitcherItem>
          </Switcher>
        }
      />
      <Body>
        <Board
          model={model}
          view={view}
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
