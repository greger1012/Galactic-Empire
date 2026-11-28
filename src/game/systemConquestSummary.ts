import type { GameState, StarSystem } from './types'
import { countUnchartedAdjacentSystems, getStarSystem, planetsInSystem } from './starSystems'

export interface SystemConquestSummary {
  systemId: string
  systemName: string
  starLabel: string
  charted: boolean
  throneWorlds: number
  contestedWorlds: number
  totalWorlds: number
  securedLabel: string
  frontierWave: number
  nextMilestone: string
  neighborHyperlanesPending: number
  fullySecured: boolean
}

function buildNextMilestone(
  system: StarSystem | undefined,
  contested: number,
  unchartedNeighbors: number,
  frontierWave: number
): string {
  if (!system?.charted) {
    return 'Chart this star by securing hyperlanes from a neighboring mandate.'
  }
  if (contested > 0) {
    const parts: string[] = []
    parts.push(
      `Clear ${contested} contested world${contested === 1 ? '' : 's'} to trigger void frontier wave ${
        frontierWave + 1
      }.`
    )
    if (unchartedNeighbors > 0) {
      parts.push(
        `Hyperlane surveys will reveal ${unchartedNeighbors} adjacent star${
          unchartedNeighbors === 1 ? '' : 's'
        }.`
      )
    }
    return parts.join(' ')
  }
  if (unchartedNeighbors > 0) {
    return `System secured. ${unchartedNeighbors} neighboring star${
      unchartedNeighbors === 1 ? '' : 's'
    } still await cartographic survey (clear sibling systems or secure new frontiers).`
  }
  if (frontierWave === 0) {
    return 'Founding mandates hold — push void frontiers here when rivals stir.'
  }
  return `Void frontier wave ${frontierWave} active — clear the next wave to deepen the mandate.`
}

export function getSystemConquestSummary(
  state: GameState,
  systemId: string
): SystemConquestSummary | null {
  const system = getStarSystem(state, systemId)
  if (!system) return null

  const worlds = planetsInSystem(state.planets, systemId)
  const throneWorlds = worlds.filter((p) => p.owner === 'player').length
  const contestedWorlds = worlds.filter((p) => p.owner === 'enemy').length
  const totalWorlds = worlds.length
  const unchartedNeighbors = countUnchartedAdjacentSystems(systemId, state.starSystems ?? [])
  const fullySecured = system.charted && contestedWorlds === 0 && totalWorlds > 0

  const securedLabel =
    totalWorlds === 0
      ? 'No worlds charted'
      : `${throneWorlds}/${totalWorlds} throne mandates secured`

  return {
    systemId,
    systemName: system.name,
    starLabel: system.starLabel,
    charted: system.charted,
    throneWorlds,
    contestedWorlds,
    totalWorlds,
    securedLabel,
    frontierWave: system.frontierWave,
    nextMilestone: buildNextMilestone(system, contestedWorlds, unchartedNeighbors, system.frontierWave),
    neighborHyperlanesPending: unchartedNeighbors,
    fullySecured,
  }
}