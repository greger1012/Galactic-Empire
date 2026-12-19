import { getBuildingLevel, getTotalShips } from './engine'
import { hasShipyardOrders } from './shipyardQueue'
import type { GameState } from './types'
import type { TutorialStepId } from './tutorial'

const HOME_WORLD_ID = 'terra-prime'
const INITIAL_SCOUT_COUNT = 2

export interface TutorialSessionSignals {
  stockpileViewed: boolean
  ledgerOpened: boolean
}

export const EMPTY_TUTORIAL_SESSION: TutorialSessionSignals = {
  stockpileViewed: false,
  ledgerOpened: false,
}

function homeworldInfrastructureExpanded(state: GameState): boolean {
  const home = state.planets.find((p) => p.id === HOME_WORLD_ID)
  if (!home) return false
  const baseline: Record<string, number> = {
    extractionHub: 1,
    solarArray: 1,
    hydroponics: 1,
  }
  for (const building of home.buildings) {
    const start = baseline[building.type]
    if (start === undefined) return true
    if (building.level > start) return true
  }
  return false
}

function researchUnderway(state: GameState): boolean {
  return state.research.current !== null || state.research.researched.length > 0
}

function voidshipCommissioned(state: GameState): boolean {
  return (
    getTotalShips(state.fleet) > INITIAL_SCOUT_COUNT || hasShipyardOrders(state.shipyardBuild)
  )
}

function neighboringWorldSelected(state: GameState): boolean {
  const selectedId = state.selectedPlanetId
  if (!selectedId || selectedId === HOME_WORLD_ID) return false
  const planet = state.planets.find((p) => p.id === selectedId)
  return planet != null
}

export function isTutorialStepComplete(
  stepId: TutorialStepId,
  state: GameState,
  session: TutorialSessionSignals
): boolean {
  switch (stepId) {
    case 'stockpile':
      return session.stockpileViewed
    case 'developWorld':
      return homeworldInfrastructureExpanded(state)
    case 'beginInquiry':
      return researchUnderway(state)
    case 'commissionHull':
      return voidshipCommissioned(state)
    case 'chartStars':
      return neighboringWorldSelected(state)
    case 'imperialLedger':
      return session.ledgerOpened
    case 'takeCommand':
      return false
    default:
      return false
  }
}

export function canAutoAdvanceTutorialStep(
  stepId: TutorialStepId,
  state: GameState,
  session: TutorialSessionSignals
): boolean {
  if (stepId === 'takeCommand') return false
  return isTutorialStepComplete(stepId, state, session)
}

/** Used in tests — throne-node tier check for develop step alternate paths. */
export function playerHasCommandCenter(state: GameState): boolean {
  return state.planets
    .filter((p) => p.owner === 'player')
    .some((p) => getBuildingLevel(p, 'commandCenter') >= 1)
}