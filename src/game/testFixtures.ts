import { FOUNDING_SYSTEM_ID } from './starSystems'
import type { Building, Planet, Resources } from './types'

const DEFAULT_RESOURCES: Resources = {
  minerals: 0,
  energy: 0,
  food: 0,
  credits: 0,
  alloys: 0,
}

export function makePlanet(
  overrides: Partial<Planet> & Pick<Planet, 'id' | 'owner'>
): Planet {
  return {
    name: overrides.name ?? overrides.id,
    type: overrides.type ?? 'terran',
    population: overrides.population ?? 1000,
    maxPopulation: overrides.maxPopulation ?? 5000,
    buildings: overrides.buildings ?? [],
    defenseRating: overrides.defenseRating ?? 20,
    systemId: overrides.systemId ?? FOUNDING_SYSTEM_ID,
    ...overrides,
  }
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
