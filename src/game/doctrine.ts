import { applyAlloyPlatingDamage } from './alloyPlating'
import { applyFleetVeterancyDamage } from './veterancy'

export type FleetBattleDoctrine = 'balanced' | 'aggressive' | 'defensive'

export const DEFAULT_FLEET_BATTLE_DOCTRINE: FleetBattleDoctrine = 'balanced'

export const FLEET_BATTLE_DOCTRINE_ORDER: FleetBattleDoctrine[] = [
  'balanced',
  'aggressive',
  'defensive',
]

export interface FleetBattleDoctrineInfo {
  id: FleetBattleDoctrine
  name: string
  summary: string
  damageDealtMult: number
  damageTakenMult: number
}

export const FLEET_BATTLE_DOCTRINES: FleetBattleDoctrineInfo[] = [
  {
    id: 'balanced',
    name: 'Balanced',
    summary: 'Standard voidfire and legion exchange — no modifiers.',
    damageDealtMult: 1,
    damageTakenMult: 1,
  },
  {
    id: 'aggressive',
    name: 'Aggressive',
    summary: 'Press every target — +15% damage dealt, +15% damage taken.',
    damageDealtMult: 1.15,
    damageTakenMult: 1.15,
  },
  {
    id: 'defensive',
    name: 'Defensive',
    summary: 'Hold the line — −15% damage dealt, −20% damage taken.',
    damageDealtMult: 0.85,
    damageTakenMult: 0.8,
  },
]

const DOCTRINE_MAP = Object.fromEntries(
  FLEET_BATTLE_DOCTRINES.map((entry) => [entry.id, entry])
) as Record<FleetBattleDoctrine, FleetBattleDoctrineInfo>

export function isFleetBattleDoctrine(value: unknown): value is FleetBattleDoctrine {
  return typeof value === 'string' && value in DOCTRINE_MAP
}

export function normalizeFleetBattleDoctrine(value: unknown): FleetBattleDoctrine {
  return isFleetBattleDoctrine(value) ? value : DEFAULT_FLEET_BATTLE_DOCTRINE
}

export function getFleetBattleDoctrineInfo(
  doctrine: FleetBattleDoctrine = DEFAULT_FLEET_BATTLE_DOCTRINE
): FleetBattleDoctrineInfo {
  return DOCTRINE_MAP[doctrine] ?? DOCTRINE_MAP.balanced
}

export type DoctrineDamageRole = 'dealt' | 'taken'

export function applyFleetBattleDoctrineDamage(
  baseDamage: number,
  role: DoctrineDamageRole,
  doctrine: FleetBattleDoctrine = DEFAULT_FLEET_BATTLE_DOCTRINE
): number {
  const info = getFleetBattleDoctrineInfo(doctrine)
  const mult = role === 'dealt' ? info.damageDealtMult : info.damageTakenMult
  if (mult === 1) return baseDamage
  if (baseDamage <= 0) return baseDamage
  return Math.floor(baseDamage * mult + 1e-9)
}

export function resolveFleetBattleDamage(
  baseDamage: number,
  attackerTeam: 'player' | 'enemy',
  targetTeam: 'player' | 'enemy',
  doctrine: FleetBattleDoctrine = DEFAULT_FLEET_BATTLE_DOCTRINE,
  fleetBattleXp = 0,
  fleetAlloyPlating = false
): number {
  if (attackerTeam === 'player' && targetTeam === 'enemy') {
    const afterDoctrine = applyFleetBattleDoctrineDamage(baseDamage, 'dealt', doctrine)
    return applyFleetVeterancyDamage(afterDoctrine, 'dealt', fleetBattleXp)
  }
  if (attackerTeam === 'enemy' && targetTeam === 'player') {
    const afterDoctrine = applyFleetBattleDoctrineDamage(baseDamage, 'taken', doctrine)
    const afterVeterancy = applyFleetVeterancyDamage(afterDoctrine, 'taken', fleetBattleXp)
    return applyAlloyPlatingDamage(afterVeterancy, 'taken', fleetAlloyPlating)
  }
  return baseDamage
}

export function formatFleetBattleDoctrineEffect(doctrine: FleetBattleDoctrine): string {
  return getFleetBattleDoctrineInfo(doctrine).summary
}
