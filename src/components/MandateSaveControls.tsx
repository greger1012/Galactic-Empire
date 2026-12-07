import { useRef, useState } from 'react'
import { createEvent } from '../game/engine'
import { MAX_MANDATE_SAVE_IMPORT_BYTES } from '../game/saveFile'
import { useGameStore } from '../store/gameStore'
import { ConfirmDialog } from './ConfirmDialog'

export function MandateSaveControls() {
  const exportMandateSave = useGameStore((s) => s.exportMandateSave)
  const importMandateSave = useGameStore((s) => s.importMandateSave)
  const empireName = useGameStore((s) => s.empireName)
  const inputRef = useRef<HTMLInputElement>(null)
  const [pendingImport, setPendingImport] = useState<string | null>(null)

  const onFilePicked = async (file: File) => {
    if (file.size > MAX_MANDATE_SAVE_IMPORT_BYTES) {
      useGameStore.setState((s) => ({
        events: [
          createEvent(
            'warning',
            `Import failed: Save file is too large to import (max ${Math.round(MAX_MANDATE_SAVE_IMPORT_BYTES / (1024 * 1024))} MB).`
          ),
          ...s.events.slice(0, 49),
        ],
      }))
      if (inputRef.current) inputRef.current.value = ''
      return
    }
    const text = await file.text()
    setPendingImport(text)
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
        aria-label="Import mandate save JSON file"
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void onFilePicked(file)
        }}
      />
      {pendingImport !== null && (
        <ConfirmDialog
          title="Import mandate save?"
          message={`Loading a backup replaces the current mandate (${empireName}). Unsaved progress since your last export will be lost.`}
          confirmLabel="Import save"
          onConfirm={() => {
            importMandateSave(pendingImport)
            setPendingImport(null)
          }}
          onCancel={() => setPendingImport(null)}
        />
      )}
    </div>
  )
}