import { EMPTY_FLEET } from './engine'
import { createInitialState } from './initialState'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import type { Building, Fleet, GameState, Planet, Resources } from './types'

const DEFAULT_RESOURCES: Resources = {
  minerals: 0,
  energy: 0,
  food: 0,
  credits: 0,
  alloys: 0,
}

export { EMPTY_FLEET }

export function makeResources(overrides: Partial<Resources> = {}): Resources {
  return { ...DEFAULT_RESOURCES, ...overrides }
}

export function makeFleet(overrides: Partial<Fleet> = {}): Fleet {
  return { ...EMPTY_FLEET, ...overrides }
}

/** Store-ready mandate with tutorial cleared; pass `paused` via store setState when needed. */
export function makeMinimalGameState(overrides: Partial<GameState> = {}): GameState {
  const initial = createInitialState()
  return {
    ...initial,
    tutorial: { completed: true, stepIndex: 0 },
    gameOver: false,
    gameWon: false,
    events: [],
    ...overrides,
  }
}

export function makePlanet(
  overrides: Partial<Planet> & Pick<Planet, 'id' | 'owner'>
): Planet {
  const planet: Planet = {
    name: overrides.name ?? overrides.id,
    type: overrides.type ?? 'terran',
    population: overrides.population ?? 1000,
    maxPopulation: overrides.maxPopulation ?? 5000,
    buildings: overrides.buildings ?? [],
    defenseRating: overrides.defenseRating ?? 20,
    systemId: overrides.systemId ?? FOUNDING_SYSTEM_ID,
    ...overrides,
  }
  if (planet.owner === 'player' && planet.defenseGrid === undefined) {
    planet.defenseGrid = 0
  }
  return planet
}

export function makeEnemySibling(
  id: string,
  faction = 'kryll',
  defenseRating = 25
): Planet {
  return makePlanet({
    id,
    owner: 'enemy',
    enemyFaction: faction,
    defenseRating,
  })
}

export function playerPlanetWithBuildings(
  buildings: Building[],
  extra?: Partial<Planet>
): Planet {
  return makePlanet({
    id: 'test-home',
    owner: 'player',
    buildings,
    ...extra,
  })
}

export const ZERO_RESOURCES: Resources = { ...DEFAULT_RESOURCES }