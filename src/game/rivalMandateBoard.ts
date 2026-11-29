import { ENEMY_FACTIONS } from './constants'
import {
  FACTION_PULSE_INTERVAL,
  PULSE_KIND_LABELS,
  getCyclesUntilPulse,
  previewFactionPulse,
  type PulseKind,
} from './factionPulse'
import { getReprisalChance } from './conquestReprisal'
import { getFactionLore } from './lore'
import { FOUNDING_SYSTEM_ID, planetsInSystem } from './starSystems'
import type { GameState } from './types'

export type ReprisalRiskTier = 'dormant' | 'watch' | 'elevated'

export interface RivalMandateRow {
  factionId: string
  name: string
  shortName: string
  color: string
  motto: string
  contestedWorlds: number
  pulseInCycles: number
  mayPulse: boolean
  likelyPulse: PulseKind | 'quiet'
  likelyPulseLabel: string
  reprisalRisk: ReprisalRiskTier
  reprisalChancePercent: number
  hotSystemCount: number
}

function hotSystemsForFaction(state: GameState, factionId: string): number {
  const systemIds = new Set(
    state.planets.map((p) => p.systemId ?? FOUNDING_SYSTEM_ID)
  )
  let count = 0
  for (const systemId of systemIds) {
    const worlds = planetsInSystem(state.planets, systemId)
    const hasPlayer = worlds.some((p) => p.owner === 'player')
    const hasFactionEnemy = worlds.some(
      (p) => p.owner === 'enemy' && p.enemyFaction === factionId
    )
    if (hasPlayer && hasFactionEnemy) count += 1
  }
  return count
}

function reprisalTier(hotSystems: number, aggression: number): ReprisalRiskTier {
  if (hotSystems === 0) return 'dormant'
  if (hotSystems >= 2 || aggression >= 0.65) return 'elevated'
  return 'watch'
}

export function getRivalMandateRows(state: GameState): RivalMandateRow[] {
  const factionIds = [
    ...new Set(
      state.planets
        .filter((p) => p.owner === 'enemy' && p.enemyFaction)
        .map((p) => p.enemyFaction!)
    ),
  ]

  const pulseIn = getCyclesUntilPulse(state.tickCount)

  return factionIds
    .map((factionId) => {
      const faction =
        getFactionLore(factionId) ?? ENEMY_FACTIONS.find((f) => f.id === factionId)
      if (!faction) return null

      const contestedWorlds = state.planets.filter(
        (p) => p.owner === 'enemy' && p.enemyFaction === factionId
      ).length
      const preview = previewFactionPulse(state.tickCount, factionId, faction.aggression)
      const hotSystemCount = hotSystemsForFaction(state, factionId)
      const reprisalRisk = reprisalTier(hotSystemCount, faction.aggression)
      const likelyKind = preview.likelyKind

      return {
        factionId,
        name: faction.name,
        shortName: faction.shortName,
        color: faction.color,
        motto: faction.motto,
        contestedWorlds,
        pulseInCycles: pulseIn,
        mayPulse: preview.mayAct,
        likelyPulse: likelyKind,
        likelyPulseLabel:
          likelyKind === 'quiet'
            ? 'Quiet pulse likely'
            : PULSE_KIND_LABELS[likelyKind as PulseKind],
        reprisalRisk,
        reprisalChancePercent: Math.round(getReprisalChance(factionId) * 100),
        hotSystemCount,
      }
    })
    .filter((row): row is RivalMandateRow => row != null)
    .sort((a, b) => b.contestedWorlds - a.contestedWorlds)
}

export function getRivalPulseSummary(tickCount: number): string {
  const inCycles = getCyclesUntilPulse(tickCount)
  return `Sector pulse every ${FACTION_PULSE_INTERVAL} cycles · next in ${inCycles}`
}