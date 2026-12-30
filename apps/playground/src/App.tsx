import type { BoardModel } from '@arktikum/arktikum-core/board'

import { Board } from '@arktikum/arktikum-core/board'
import { Body, Favicon, Layout } from '@arktikum/components-site'
import { parseProject } from '@arktikum/ms-project-file'
import { useEffect, useState } from 'react'

import { ImportButton } from './components/ImportButton.tsx'
import { generateBoardData } from './data/boardData.ts'
import { toBoardModel } from './data/msProject.ts'

import '@arktikum/arktikum-core/styles.css'
import '@arktikum/calendar-react/styles.css'
import '@arktikum/components-react/styles.css'
import '@arktikum/components-site/styles.css'
import '@arktikum/gantt-react/styles.css'
import '@arktikum/kanban-react/styles.css'

interface Project {
  /** The board keeps its initial model, so every project needs its own board. */
  key: number
  model: BoardModel
}

export function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [project, setProject] = useState<Project>(() => ({ key: 0, model: generateBoardData() }))
  const [importError, setImportError] = useState<string | null>(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  const importFile = async (file: File) => {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const model = toBoardModel(parseProject(bytes), file.name.replace(/\.(mpp|xml)$/i, ''))
      setProject(({ key }) => ({ key: key + 1, model }))
      setImportError(null)
    } catch (error) {
      setImportError(error instanceof Error ? error.message : String(error))
    }
  }

  return (
    <Layout>
      <Favicon />
      <Body style={{ paddingLeft: 8, paddingRight: 8 }}>
        <Board
          key={project.key}
          branded={true}
          model={project.model}
          theme={theme}
          onThemeChange={setTheme}
          initialState={{
            sidebarCollapsed: false,
          }}
          toolbarActions={
            <>
              {importError !== null && <span role="alert">{importError}</span>}
              <ImportButton onFileSelect={(file) => void importFile(file)} />
            </>
          }
        />
      </Body>
    </Layout>
  )
}
