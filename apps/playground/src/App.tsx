import { Board } from '@arktikum/arktikum-core/board'
import { Button } from '@arktikum/components-react'
import { Body, Favicon, FloatingToolbar, FloatingToolbarSection, Header, Layout } from '@arktikum/components-site'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { generateBoardData } from './data/boardData.ts'

import '@arktikum/arktikum-core/styles.css'
import '@arktikum/components-react/styles.css'
import '@arktikum/components-site/styles.css'
import '@arktikum/gantt-react/styles.css'
import '@arktikum/kanban-react/styles.css'

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const model = useMemo(() => generateBoardData(), [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  return (
    <Layout>
      <Favicon />
      <Header title="Arktikum" />
      <Body style={{ paddingLeft: 8, paddingRight: 8 }}>
        <Board model={model} />
        <FloatingToolbar>
          <FloatingToolbarSection>
            <Button onClick={toggleTheme}>{theme === 'light' ? 'Dark' : 'Light'}</Button>
          </FloatingToolbarSection>
        </FloatingToolbar>
      </Body>
    </Layout>
  )
}
