import type { GameState, Resources } from './types'

const RESOURCE_KEYS: (keyof Resources)[] = ['minerals', 'energy', 'food', 'credits', 'alloys']

/** Throws via expect() callers — validates mandate state after load or simulation ticks. */
export function assertMandateStateHealthy(state: GameState): void {
  for (const key of RESOURCE_KEYS) {
    const value = state.resources[key]
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error(`Invalid resource ${key}: ${String(value)}`)
    }
    if (value < 0) {
      throw new Error(`Negative stockpile ${key}: ${value}`)
    }
  }

  for (const [ship, count] of Object.entries(state.fleet)) {
    if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
      throw new Error(`Invalid fleet ${ship}: ${String(count)}`)
    }
  }

  if (typeof state.tickCount !== 'number' || !Number.isFinite(state.tickCount) || state.tickCount < 0) {
    throw new Error(`Invalid tickCount: ${String(state.tickCount)}`)
  }

  if (typeof state.warWeariness === 'number' && (!Number.isFinite(state.warWeariness) || state.warWeariness < 0)) {
    throw new Error(`Invalid warWeariness: ${state.warWeariness}`)
  }

  for (const planet of state.planets) {
    if ('contentment' in planet && planet.contentment !== undefined) {
      const c = planet.contentment
      if (typeof c !== 'number' || !Number.isFinite(c)) {
        throw new Error(`Invalid contentment on ${planet.id}`)
      }
    }
    if ('insurrection' in planet && planet.insurrection !== undefined) {
      const ins = planet.insurrection
      if (typeof ins !== 'number' || !Number.isFinite(ins) || ins < 0) {
        throw new Error(`Invalid insurrection on ${planet.id}`)
      }
    }
    if ('population' in planet && planet.population !== undefined) {
      const pop = planet.population
      if (typeof pop !== 'number' || !Number.isFinite(pop) || pop < 0) {
        throw new Error(`Invalid population on ${planet.id}`)
      }
    }
  }
}