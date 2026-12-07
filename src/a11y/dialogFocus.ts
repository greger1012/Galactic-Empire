/** Collect visible, enabled focusable elements inside a dialog surface. */
export function getDialogFocusables(root: HTMLElement): HTMLElement[] {
  const selector =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false
    return el.getClientRects().length > 0
  })
}

export function handleDialogTabKey(event: KeyboardEvent, root: HTMLElement): void {
  if (event.key !== 'Tab') return
  const nodes = getDialogFocusables(root)
  if (nodes.length === 0) return
  const first = nodes[0]
  const last = nodes[nodes.length - 1]
  const active = document.activeElement
  if (event.shiftKey) {
    if (active === first || !root.contains(active)) {
      event.preventDefault()
      last.focus()
    }
  } else if (active === last || !root.contains(active)) {
    event.preventDefault()
    first.focus()
  }
}