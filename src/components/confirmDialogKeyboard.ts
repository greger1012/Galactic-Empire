export type ConfirmDialogKeyAction = 'cancel' | 'ignore'

/** Escape cancels the in-game confirm dialog; Enter follows the focused button. */
export function resolveConfirmDialogKey(key: string): ConfirmDialogKeyAction {
  if (key === 'Escape') return 'cancel'
  return 'ignore'
}