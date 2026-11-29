import { useEffect, useState } from 'react'
import { formatRelativeSavedTime } from '../game/relativeSavedTime'
import { useGameStore } from '../store/gameStore'

const TICK_MS = 30_000

export function LastSavedIndicator() {
  const lastSavedAtMs = useGameStore((s) => s.lastSavedAtMs)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), TICK_MS)
    return () => window.clearInterval(id)
  }, [])

  const label =
    lastSavedAtMs == null ? 'Not saved yet' : formatRelativeSavedTime(lastSavedAtMs, nowMs)

  return (
    <span
      className="last-saved-indicator"
      data-testid="last-saved-indicator"
      aria-live="polite"
      title="When this mandate was last saved this session"
    >
      {label}
    </span>
  )
}