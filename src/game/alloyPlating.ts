import type { DoctrineDamageRole } from './doctrine'
import { isAffordable } from './affordability'
import type { Resources } from './types'

export const ALLOY_PLATING_NAME = 'Alloy Plating'
export const ALLOY_PLATING_ALLOY_COST = 150
export const ALLOY_PLATING_DAMAGE_TAKEN_MULT = 0.95

export const ALLOY_PLATING_SUMMARY = 'Alloy-laminated hulls — −5% damage taken in every engagement.'

export function getAlloyPlatingCost(): Resources {
  return { minerals: 0, energy: 0, food: 0, credits: 0, alloys: ALLOY_PLATING_ALLOY_COST }
}

export function normalizeFleetAlloyPlating(value: unknown): boolean {
  return value === true
}

export function canRefitAlloyPlating(resources: Resources, alreadyFitted: boolean): boolean {
  if (alreadyFitted) return false
  return isAffordable(resources, getAlloyPlatingCost())
}

export function applyAlloyPlatingDamage(
  baseDamage: number,
  role: DoctrineDamageRole,
  fitted: boolean
): number {
  if (!fitted || role !== 'taken') return baseDamage
  if (baseDamage <= 0) return baseDamage
  return Math.max(1, Math.floor(baseDamage * ALLOY_PLATING_DAMAGE_TAKEN_MULT + 1e-9))
}

export function alloyPlatingRefitMessage(): string {
  return `${ALLOY_PLATING_NAME} refit complete (−${ALLOY_PLATING_ALLOY_COST} alloys). The armada now takes 5% less damage.`
}
