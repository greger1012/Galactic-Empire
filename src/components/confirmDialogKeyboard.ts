export type ConfirmDialogKeyAction = 'confirm' | 'cancel' | 'ignore'

/** Maps keyboard events for the in-game confirm dialog (Esc cancel, Enter confirm). */
export function resolveConfirmDialogKey(key: string): ConfirmDialogKeyAction {
  if (key === 'Escape') return 'cancel'
  if (key === 'Enter') return 'confirm'
  return 'ignore'
}