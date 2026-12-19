import { DEFAULT_SETTINGS, GanttChart } from '@arktikum/arktikum-core'
import { Body, Button, FloatingToolbar, FloatingToolbarSection, Header, Layout } from '@arktikum/site-components'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { generateMockData } from './data/mockData.ts'

import '@arktikum/gantt-react/styles.css'
import '@arktikum/site-components/styles.css'

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const model = useMemo(() => generateMockData(), [])

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))
  }, [])

  return (
    <Layout>
      <Header title="Arktikum" />
      <Body>
        <GanttChart
          model={model}
          settings={DEFAULT_SETTINGS}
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
