import { EMPTY_FLEET } from './engine'
import { createInitialState } from './initialState'
import { FOUNDING_SYSTEM_ID, createInitialStarSystems } from './starSystems'
import type { Building, BuildingType, Fleet, GameState, Planet, PlanetType, Resources } from './types'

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

const BENCHMARK_SYSTEM_IDS = createInitialStarSystems()
  .filter((system) => system.charted)
  .map((system) => system.id)

const BENCHMARK_PLANET_TYPES: PlanetType[] = [
  'terran',
  'desert',
  'volcanic',
  'jungle',
  'oceanic',
  'barren',
  'ice',
  'habitable',
]

const BENCHMARK_BUILDING_SET: BuildingType[] = [
  'extractionHub',
  'solarArray',
  'hydroponics',
  'commandCenter',
  'alloyFoundry',
  'shieldGenerator',
  'shipyard',
]

function lateGamePlanetBuildings(index: number): Building[] {
  return BENCHMARK_BUILDING_SET.map((type, buildingIndex) => ({
    type,
    level: 1 + ((index + buildingIndex) % 3),
  }))
}

/** Many player worlds with garrisons, grids, and mixed pressure — for perf harnesses only. */
export function buildLateGameBenchmarkPlanets(playerWorldCount = 52): Planet[] {
  const designations = ['forge', 'agri', 'hive', 'trade', 'fortress'] as const
  const planets: Planet[] = []

  for (let index = 0; index < playerWorldCount; index++) {
    const systemId = BENCHMARK_SYSTEM_IDS[index % BENCHMARK_SYSTEM_IDS.length] ?? FOUNDING_SYSTEM_ID
    const type = BENCHMARK_PLANET_TYPES[index % BENCHMARK_PLANET_TYPES.length] ?? 'terran'
    planets.push(
      makePlanet({
        id: `bench-throne-${index}`,
        owner: 'player',
        name: `Bench Throne ${index + 1}`,
        type,
        systemId,
        population: 800 + (index % 9) * 220,
        maxPopulation: 4800 + (index % 5) * 400,
        buildings: lateGamePlanetBuildings(index),
        garrison: index % 4,
        defenseGrid: index % 3,
        contentment: 18 + (index % 70),
        insurrection: index % 11 === 0 ? 72 : index % 7 === 0 ? 48 : 8,
        worldDesignation: designations[index % designations.length],
        designationRetooling: index % 13 === 0 ? 2 : undefined,
        defenseRating: 22 + (index % 6) * 4,
        raidCooldownCycles: index % 5 === 0 ? 3 : 0,
        raidIncoming: index % 17 === 0,
        greatWorkId: index % 19 === 0 ? 'orbital-foundry' : undefined,
        greatWorkCyclesRemaining: index % 19 === 0 ? 3 : undefined,
      })
    )
  }

  for (let index = 0; index < 18; index++) {
    const systemId = BENCHMARK_SYSTEM_IDS[index % BENCHMARK_SYSTEM_IDS.length] ?? FOUNDING_SYSTEM_ID
    planets.push(
      makePlanet({
        ...makeEnemySibling(`bench-rival-${index}`, index % 2 === 0 ? 'kryll' : 'nexus', 20 + (index % 8)),
        systemId,
      })
    )
  }

  return planets
}