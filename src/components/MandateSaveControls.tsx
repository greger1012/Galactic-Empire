import { useRef } from 'react'
import { useGameStore } from '../store/gameStore'

export function MandateSaveControls() {
  const exportMandateSave = useGameStore((s) => s.exportMandateSave)
  const importMandateSave = useGameStore((s) => s.importMandateSave)
  const inputRef = useRef<HTMLInputElement>(null)

  const onFilePicked = async (file: File) => {
    const text = await file.text()
    importMandateSave(text)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
  <div className="mandate-save-controls">
    <button
      type="button"
      className="btn btn-ghost btn-compact"
      onClick={() => exportMandateSave()}
      title="Download a JSON backup of this mandate"
    >
      Export save
    </button>
    <button
      type="button"
      className="btn btn-ghost btn-compact"
      onClick={() => inputRef.current?.click()}
      title="Load a JSON mandate backup from disk"
    >
      Import save
    </button>
    <input
      ref={inputRef}
      type="file"
      accept="application/json,.json"
      className="mandate-save-input"
      onChange={(e) => {
        const file = e.target.files?.[0]
        if (file) void onFilePicked(file)
      }}
    />
  </div>
  )
}