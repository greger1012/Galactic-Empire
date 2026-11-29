/** Relative “last saved” label for the mandate save indicator (session timestamps only). */
export function formatRelativeSavedTime(savedAtMs: number, nowMs: number): string {
  const deltaMs = Math.max(0, nowMs - savedAtMs)
  const minuteMs = 60_000
  const hourMs = 60 * minuteMs

  if (deltaMs < minuteMs) {
    return 'Saved just now'
  }

  if (deltaMs < hourMs) {
    const minutes = Math.floor(deltaMs / minuteMs)
    return minutes === 1 ? 'Saved 1 min ago' : `Saved ${minutes} min ago`
  }

  const hours = Math.floor(deltaMs / hourMs)
  return hours === 1 ? 'Saved 1 hr ago' : `Saved ${hours} hr ago`
}