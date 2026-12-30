import { Button } from '@arktikum/components-react'
import { type ChangeEvent, useRef } from 'react'

interface ImportButtonProps {
  onFileSelect: (file: File) => void
}

export function ImportButton({ onFileSelect }: ImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Without it, the same file can't be selected again.
    event.target.value = ''
    if (file) {
      onFileSelect(file)
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".mpp,.xml"
        hidden
        onChange={handleChange}
      />
      <Button
        onClick={() => inputRef.current?.click()}
        title="Import a Microsoft Project file (.mpp or .xml)"
      >
        Import MS Project
      </Button>
    </>
  )
}
