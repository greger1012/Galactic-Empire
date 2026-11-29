import { describe, expect, it } from 'vitest'
import {
  DEFAULT_WORLD_DESIGNATION,
  DESIGNATION_CHANGE_CREDIT_COST,
  DESIGNATION_RETOOLING_CYCLES,
  DESIGNATION_RETOOLING_OUTPUT_MULT,
  WORLD_DESIGNATION_LABELS,
  designationContentmentFactor,
  designationResourceMult,
  designationRetoolingMult,
  migratePlanetsWorldDesignation,
  normalizeWorldDesignation,
  resolvePlanetDesignation,
} from './worldDesignation'
import { calculateProduction, getEffectiveMaxPopulation } from './engine'
import { getContentmentFactors } from './contentment'
import { getTechModifiers } from './research'
import { makePlanet, playerPlanetWithBuildings } from './testFixtures'
import { useGameStore } from '../store/gameStore'
import { mergePersistedSave } from './saveFile'
import { createInitialState } from './initialState'

const NO_MODS = getTechModifiers([])

describe('world designation defaults', () => {
  it('treats unassigned as neutral multipliers', () => {
    const planet = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }])
    expect(resolvePlanetDesignation(planet)).toBe(DEFAULT_WORLD_DESIGNATION)
    expect(designationResourceMult(planet, 'minerals')).toBe(1)
    expect(designationRetoolingMult(planet)).toBe(1)
    const rates = calculateProduction([planet], NO_MODS)
    expect(rates.minerals).toBe(3)
  })

  it('migrates old saves to unassigned', () => {
    const planet = makePlanet({ id: 'legacy', owner: 'player' })
    const [migrated] = migratePlanetsWorldDesignation([planet])
    expect(migrated.worldDesignation).toBe(DEFAULT_WORLD_DESIGNATION)
    expect(migrated.designationRetooling).toBeUndefined()
  })

  it('rejects invalid designation ids on normalize', () => {
    expect(normalizeWorldDesignation('invalid')).toBe(DEFAULT_WORLD_DESIGNATION)
  })
})

describe('designation output multipliers', () => {
  it('boosts forge minerals and energy and cuts food', () => {
    const planet = playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 1 },
        { type: 'solarArray', level: 1 },
        { type: 'hydroponics', level: 1 },
      ],
      { worldDesignation: 'forge' }
    )
    const rates = calculateProduction([planet], NO_MODS)
    expect(rates.minerals).toBeCloseTo(3 * 1.25)
    expect(rates.energy).toBeCloseTo(4 * 1.25)
    expect(rates.food).toBeCloseTo(3 * 1.2 * 0.8)
  })

  it('boosts agri food and reduces minerals', () => {
    const planet = playerPlanetWithBuildings(
      [
        { type: 'hydroponics', level: 1 },
        { type: 'extractionHub', level: 1 },
      ],
      { worldDesignation: 'agri' }
    )
    const rates = calculateProduction([planet], NO_MODS)
    expect(rates.food).toBeCloseTo(3 * 1.2 * 1.3)
    expect(rates.minerals).toBeCloseTo(3 * 0.85)
  })

  it('boosts trade credits and trims minerals', () => {
    const planet = playerPlanetWithBuildings(
      [{ type: 'commandCenter', level: 2 }],
      { worldDesignation: 'trade' }
    )
    const rates = calculateProduction([planet], NO_MODS)
    expect(rates.credits).toBeCloseTo(2 * 1.25)
  })

  it('raises hive population cap by 15%', () => {
    const planet = makePlanet({
      id: 'hive',
      owner: 'player',
      maxPopulation: 5000,
      worldDesignation: 'hive',
    })
    expect(getEffectiveMaxPopulation(planet, NO_MODS)).toBe(5750)
  })
})

describe('designation contentment and retooling', () => {
  const stableCtx = {
    planets: [makePlanet({ id: 'home', owner: 'player', population: 500, maxPopulation: 5000 })],
    empireNetFood: 3,
    empireNetCredits: 2,
    mods: NO_MODS,
  }

  it('adds forge smog and hive crowding factors', () => {
    const forge = makePlanet({ id: 'forge', owner: 'player', worldDesignation: 'forge' })
  const forgeFactors = getContentmentFactors(forge, stableCtx)
    expect(forgeFactors.find((f) => f.id === 'designation-forge')).toMatchObject({
      label: 'Forge smog',
      delta: -4,
    })
    const hive = makePlanet({ id: 'hive', owner: 'player', worldDesignation: 'hive' })
    const hiveFactors = getContentmentFactors(hive, stableCtx)
    expect(hiveFactors.find((f) => f.id === 'designation-hive')).toMatchObject({
      label: 'Hive crowding',
      delta: -6,
    })
    expect(designationContentmentFactor(makePlanet({ id: 'a', owner: 'player', worldDesignation: 'agri' }))).toBeNull()
  })

  it('applies retooling output penalty', () => {
    const planet = playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], {
      worldDesignation: 'agri',
      designationRetooling: 2,
    })
    expect(designationRetoolingMult(planet)).toBe(DESIGNATION_RETOOLING_OUTPUT_MULT)
    const rates = calculateProduction([planet], NO_MODS)
    expect(rates.minerals).toBeCloseTo(3 * 0.85 * DESIGNATION_RETOOLING_OUTPUT_MULT)
  })
})

describe('setPlanetDesignation store action', () => {
  it('charges credits, starts retooling, and skips when unchanged', () => {
    useGameStore.getState().resetGame()
    useGameStore.setState({
      resources: { minerals: 0, energy: 0, food: 0, credits: 500, alloys: 0 },
    })
    const state = useGameStore.getState()
    const home = state.planets.find((p) => p.owner === 'player')
    if (!home) throw new Error('missing home planet')
    const creditsBefore = state.resources.credits

    useGameStore.getState().setPlanetDesignation(home.id, 'forge')
    let next = useGameStore.getState()
    const updated = next.planets.find((p) => p.id === home.id)
    expect(updated?.worldDesignation).toBe('forge')
    expect(updated?.designationRetooling).toBe(DESIGNATION_RETOOLING_CYCLES)
    expect(next.resources.credits).toBe(creditsBefore - DESIGNATION_CHANGE_CREDIT_COST)
    expect(next.events[0]?.message).toContain(WORLD_DESIGNATION_LABELS.forge)

    useGameStore.getState().setPlanetDesignation(home.id, 'forge')
    expect(useGameStore.getState().resources.credits).toBe(next.resources.credits)
  })
})

describe('save merge migration', () => {
  it('defaults missing designation fields when loading partial save', () => {
    const current = createInitialState()
    const home = current.planets.find((p) => p.owner === 'player')
    if (!home) throw new Error('missing home')
    const merged = mergePersistedSave(
      {
        planets: [{ ...home, worldDesignation: undefined, designationRetooling: undefined }],
      },
      current
    )
    const loaded = merged.planets.find((p) => p.id === home.id)
    expect(loaded?.worldDesignation).toBe(DEFAULT_WORLD_DESIGNATION)
  })
})
