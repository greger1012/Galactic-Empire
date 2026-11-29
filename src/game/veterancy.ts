import type { ConquestThreatTier } from './conquestAssessment'
import type { DoctrineDamageRole } from './doctrine'
import { getTotalShips } from './engine'
import type { Fleet } from './types'

export type FleetVeterancyRankId = 'green' | 'seasoned' | 'veteran' | 'elite'

export const DEFAULT_FLEET_BATTLE_XP = 0

export interface FleetVeterancyRankInfo {
  id: FleetVeterancyRankId
  name: string
  minXp: number
  maxXp: number | null
  summary: string
  damageDealtMult: number
  damageTakenMult: number
}

export const FLEET_VETERANCY_RANKS: FleetVeterancyRankInfo[] = [
  {
    id: 'green',
    name: 'Green',
    minXp: 0,
    maxXp: 2,
    summary: 'Untested void crews — no combat modifiers.',
    damageDealtMult: 1,
    damageTakenMult: 1,
  },
  {
    id: 'seasoned',
    name: 'Seasoned',
    minXp: 3,
    maxXp: 5,
    summary: 'Battle-tested wings — +5% damage dealt.',
    damageDealtMult: 1.05,
    damageTakenMult: 1,
  },
  {
    id: 'veteran',
    name: 'Veteran',
    minXp: 6,
    maxXp: 9,
    summary: 'Hardened armada — +10% damage dealt, −5% damage taken.',
    damageDealtMult: 1.1,
    damageTakenMult: 0.95,
  },
  {
    id: 'elite',
    name: 'Elite',
    minXp: 10,
    maxXp: null,
    summary: 'Apex void veterans — +15% damage dealt, −10% damage taken.',
    damageDealtMult: 1.15,
    damageTakenMult: 0.9,
  },
]

const RANK_BY_ID = Object.fromEntries(FLEET_VETERANCY_RANKS.map((rank) => [rank.id, rank])) as Record<
  FleetVeterancyRankId,
  FleetVeterancyRankInfo
>

const HIGH_DEFENSE_THREATS = new Set<ConquestThreatTier>(['punishing', 'dire', 'apex'])

export function normalizeFleetBattleXp(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_FLEET_BATTLE_XP
  return Math.max(0, Math.floor(value))
}

export function getFleetVeterancyRank(fleetBattleXp: number): FleetVeterancyRankInfo {
  const xp = normalizeFleetBattleXp(fleetBattleXp)
  for (let index = FLEET_VETERANCY_RANKS.length - 1; index >= 0; index -= 1) {
    const rank = FLEET_VETERANCY_RANKS[index]
    if (xp >= rank.minXp) return rank
  }
  return RANK_BY_ID.green
}

export function getFleetVeterancyRankInfo(fleetBattleXp: number): FleetVeterancyRankInfo {
  return getFleetVeterancyRank(fleetBattleXp)
}

export function getNextFleetVeterancyRank(
  fleetBattleXp: number
): FleetVeterancyRankInfo | null {
  const current = getFleetVeterancyRank(fleetBattleXp)
  const currentIndex = FLEET_VETERANCY_RANKS.findIndex((rank) => rank.id === current.id)
  if (currentIndex < 0 || currentIndex >= FLEET_VETERANCY_RANKS.length - 1) return null
  return FLEET_VETERANCY_RANKS[currentIndex + 1]
}

export function getFleetVeterancyProgress(fleetBattleXp: number): {
  currentXp: number
  rankMinXp: number
  nextRankMinXp: number | null
  xpIntoRank: number
  xpToNextRank: number | null
} {
  const xp = normalizeFleetBattleXp(fleetBattleXp)
  const rank = getFleetVeterancyRank(xp)
  const next = getNextFleetVeterancyRank(xp)
  if (!next) {
    return {
      currentXp: xp,
      rankMinXp: rank.minXp,
      nextRankMinXp: null,
      xpIntoRank: xp - rank.minXp,
      xpToNextRank: null,
    }
  }
  return {
    currentXp: xp,
    rankMinXp: rank.minXp,
    nextRankMinXp: next.minXp,
    xpIntoRank: xp - rank.minXp,
    xpToNextRank: next.minXp - xp,
  }
}

export function formatFleetVeterancyEffect(fleetBattleXp: number): string {
  return getFleetVeterancyRankInfo(fleetBattleXp).summary
}

export function formatFleetVeterancyProgress(fleetBattleXp: number): string {
  const progress = getFleetVeterancyProgress(fleetBattleXp)
  if (progress.xpToNextRank == null) {
    return `${progress.currentXp} battle XP — apex rank held`
  }
  const next = getNextFleetVeterancyRank(fleetBattleXp)
  const nextName = next?.name ?? 'next rank'
  return `${progress.currentXp} battle XP — ${progress.xpToNextRank} to ${nextName}`
}

export function isHighDefenseConquestThreat(tier: ConquestThreatTier): boolean {
  return HIGH_DEFENSE_THREATS.has(tier)
}

export type FleetEngagementOutcome = 'victory' | 'defeat'

export function battleXpDeltaForOutcome(
  outcome: FleetEngagementOutcome,
  highDefense: boolean
): number {
  if (outcome === 'defeat') return -2
  return highDefense ? 2 : 1
}

export function applyFleetVeterancyDamage(
  baseDamage: number,
  role: DoctrineDamageRole,
  fleetBattleXp: number
): number {
  const info = getFleetVeterancyRankInfo(fleetBattleXp)
  const mult = role === 'dealt' ? info.damageDealtMult : info.damageTakenMult
  if (mult === 1) return baseDamage
  if (baseDamage <= 0) return baseDamage
  return Math.max(1, Math.floor(baseDamage * mult + 1e-9))
}

export interface FleetVeterancyPatch {
  fleetBattleXp: number
  rankChangeMessage: string | null
}

export function computeFleetVeterancyPatch(
  currentXp: number,
  outcome: FleetEngagementOutcome,
  highDefense: boolean,
  fleetAfter: Fleet
): FleetVeterancyPatch {
  const prevRank = getFleetVeterancyRank(currentXp)
  let nextXp = currentXp

  if (getTotalShips(fleetAfter) === 0) {
    nextXp = 0
  } else {
    nextXp = Math.max(0, currentXp + battleXpDeltaForOutcome(outcome, highDefense))
  }

  const nextRank = getFleetVeterancyRank(nextXp)
  const rankChangeMessage =
    prevRank.id !== nextRank.id
      ? nextRank.minXp > prevRank.minXp
        ? `Fleet veterancy risen to ${nextRank.name}. ${nextRank.summary}`
        : `Fleet veterancy fell to ${nextRank.name}. ${nextRank.summary}`
      : null

  return { fleetBattleXp: nextXp, rankChangeMessage }
}

export function fleetAnnihilationVeterancyPatch(currentXp: number): FleetVeterancyPatch {
  const prevRank = getFleetVeterancyRank(currentXp)
  const nextRank = RANK_BY_ID.green
  const rankChangeMessage =
    prevRank.id !== nextRank.id
      ? `Fleet veterancy fell to ${nextRank.name}. ${nextRank.summary}`
      : null
  return { fleetBattleXp: 0, rankChangeMessage }
}