import type { IHistory } from '@arktikum/gantt-core'
import type { KeyboardEvent, RefObject } from 'react'

import { useCallback } from 'react'

const TEXT_FIELD_SELECTOR = 'input:not([type="range"]), textarea, [contenteditable="true"]'

/** Undo: Cmd/Ctrl+Z. Redo: Cmd/Ctrl+Shift+Z or Ctrl+Y. */
export function useHistoryKeys(historyRef: RefObject<IHistory | null>): (event: KeyboardEvent) => void {
  return useCallback(
    (event) => {
      // Text fields have their own undo.
      if (!(event.metaKey || event.ctrlKey) || event.altKey || (event.target as Element).matches(TEXT_FIELD_SELECTOR)) {
        return
      }

      const key = event.key.toLowerCase()
      const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey)
      if (!isRedo && key !== 'z') {
        return
      }

      event.preventDefault()
      if (isRedo) {
        historyRef.current?.forward()
      } else {
        historyRef.current?.back()
      }
    },
    [historyRef]
  )
}
