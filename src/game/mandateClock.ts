/** Whether the mandate cycle timer may advance (session pause blocks ticks only). */
export function canAdvanceMandateCycle(paused: boolean): boolean {
  return !paused
}