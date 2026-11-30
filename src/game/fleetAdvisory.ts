import { SHIP_INFO } from './constants'
import { isAffordable } from './affordability'
import { getShipCost } from './engine'
import { formatShipyardAssemblyAdvisory, hasShipyardOrders } from './shipyardQueue'
import type { Resources } from './types'
import {
  buildConquestDossier,
  type ConquestThreatTier,
} from './conquestAssessment'
import type { TechModifiers } from './research'
import type { Fleet, GameState, ShipType } from './types'

const TIER_RANK: Record<ConquestThreatTier, number> = {
  apex: 0,
  dire: 1,
  punishing: 2,
  contested: 3,
  favorable: 4,
}

const THREAT_LABELS: Record<ConquestThreatTier, string> = {
  favorable: 'Favorable exchange',
  contested: 'Contested lanes',
  punishing: 'Punishing assault',
  dire: 'Dire mismatch',
  apex: 'Apex bastion',
}

export interface ShipCommissionHint {
  shipType: ShipType
  shipName: string
  icon: string
  affordable: boolean
  cost: Resources
  currentLabel: string
  projectedLabel: string
  improvesTier: boolean
  improvesProjection: boolean
  detail: string
}

export interface FleetCommissionAdvisory {
  hasTarget: boolean
  planetName?: string
  currentTier?: ConquestThreatTier
  currentLabel?: string
  headline?: string
  /** Void Forge hulls already ordered — ETAs when advising further commissions. */
  assemblyNote?: string
  hints: ShipCommissionHint[]
}

function formatDeltaSummary(
  before: ConquestThreatTier,
  after: ConquestThreatTier,
  planetName: string,
  shipName: string,
  ratioBefore: number,
  ratioAfter: number
): string {
  if (TIER_RANK[after] > TIER_RANK[before]) {
    return `+1 ${shipName} shifts ${planetName} from ${THREAT_LABELS[before]} → ${THREAT_LABELS[after]}.`
  }
  if (ratioAfter > ratioBefore + 0.02) {
    const bump = Math.round((ratioAfter / ratioBefore - 1) * 100)
    return `+1 ${shipName} raises void projection ~${bump}% vs ${planetName}'s aegis.`
  }
  return `Marginal gain on ${planetName} — consider another hull class.`
}

export function getFleetCommissionAdvisory(
  state: GameState,
  fleet: Fleet,
  resources: Resources,
  mods: TechModifiers
): FleetCommissionAdvisory {
  const planetId = state.selectedPlanetId
  const planet = state.planets.find((p) => p.id === planetId)
  if (!planet || planet.owner !== 'enemy') {
    return { hasTarget: false, hints: [] }
  }

  const current = buildConquestDossier(state, planet.id, fleet, mods)
  if (!current) return { hasTarget: false, hints: [] }

  const hints: ShipCommissionHint[] = []
  let bestHeadline: string | undefined
  let bestRank = TIER_RANK[current.threatTier]

  for (const shipType of Object.keys(SHIP_INFO) as ShipType[]) {
    const info = SHIP_INFO[shipType]
    const cost = getShipCost(shipType, mods)
    const affordable = isAffordable(resources, cost)
    const hypothetical: Fleet = { ...fleet, [shipType]: fleet[shipType] + 1 }
    const projected = buildConquestDossier(state, planet.id, hypothetical, mods)
    if (!projected) continue

    const improvesTier = TIER_RANK[projected.threatTier] > TIER_RANK[current.threatTier]
    const improvesProjection = projected.powerRatio > current.powerRatio + 0.01
    const detail = formatDeltaSummary(
      current.threatTier,
      projected.threatTier,
      planet.name,
      info.name,
      current.powerRatio,
      projected.powerRatio
    )

    hints.push({
      shipType,
      shipName: info.name,
      icon: info.icon,
      affordable,
      cost,
      currentLabel: current.threatLabel,
      projectedLabel: projected.threatLabel,
      improvesTier,
      improvesProjection,
      detail,
    })

    if (improvesTier && TIER_RANK[projected.threatTier] > bestRank) {
      bestRank = TIER_RANK[projected.threatTier]
      bestHeadline = detail
    }
  }

  hints.sort((a, b) => {
    if (a.improvesTier !== b.improvesTier) return a.improvesTier ? -1 : 1
    if (a.improvesProjection !== b.improvesProjection) return a.improvesProjection ? -1 : 1
    return 0
  })

  const headline =
    bestHeadline ??
    (current.threatTier === 'favorable' || current.threatTier === 'apex'
      ? `Assault on ${planet.name}: ${current.threatLabel}. Reinforce to blunt losses.`
      : `Assault on ${planet.name}: ${current.threatLabel}. Order hulls below — keels assemble over mandate cycles.`)
  const visibleHints = hints.filter((h) => h.improvesTier || h.improvesProjection).slice(0, 4)
  const assemblyNote =
    hasShipyardOrders(state.shipyardBuild) && visibleHints.length > 0
      ? formatShipyardAssemblyAdvisory(state.shipyardBuild)
      : undefined

  return {
    hasTarget: true,
    planetName: planet.name,
    currentTier: current.threatTier,
    currentLabel: current.threatLabel,
    headline,
    assemblyNote,
    hints: visibleHints,
  }
}