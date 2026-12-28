import { Board } from '@arktikum/arktikum-core/board'
import { Body, Favicon, Layout } from '@arktikum/components-site'
import { useEffect, useMemo, useState } from 'react'

import { generateBoardData } from './data/boardData.ts'

import '@arktikum/arktikum-core/styles.css'
import '@arktikum/calendar-react/styles.css'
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

  return (
    <Layout>
      <Favicon />
      <Body style={{ paddingLeft: 8, paddingRight: 8 }}>
        <Board
          branded={true}
          model={model}
          theme={theme}
          onThemeChange={setTheme}
          initialState={{
            sidebarCollapsed: false
          }}
        />
      </Body>
    </Layout>
  )
}
