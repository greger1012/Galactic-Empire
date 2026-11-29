import { describe, expect, it } from 'vitest'
import {
  CONTENTMENT_DRIFT_PER_TICK,
  CONTENTMENT_HIGH_BONUS_MULT,
  CONTENTMENT_HIGH_THRESHOLD,
  CONTENTMENT_LOW_THRESHOLD,
  CONTENTMENT_RIOTS_PENALTY_MULT,
  CONTENTMENT_RIOTS_THRESHOLD,
  CONTENTMENT_UNREST_PENALTY_MULT,
  DEFAULT_CONTENTMENT,
  clampContentment,
  contentmentProductionMult,
  conquestContentmentStart,
  driftContentmentToward,
  getContentmentFactors,
  getContentmentLabel,
  getContentmentTarget,
  migratePlanetsContentment,
  resolvePlanetContentment,
  tickPlanetContentment,
} from './contentment'
import { getTechModifiers } from './research'
import { makePlanet } from './testFixtures'

const NO_MODS = getTechModifiers([])

describe('contentment defaults and migration', () => {
  it('defaults missing save fields to 60', () => {
    const planet = makePlanet({ id: 'old', owner: 'player' })
    expect(resolvePlanetContentment(planet)).toBe(DEFAULT_CONTENTMENT)
    const [migrated] = migratePlanetsContentment([planet])
    expect(migrated.contentment).toBe(DEFAULT_CONTENTMENT)
  })

  it('preserves stored values and clamps on read', () => {
    const planet = makePlanet({ id: 'p', owner: 'player', contentment: 150 })
    expect(resolvePlanetContentment(planet)).toBe(100)
  })

  it('sets low morale on freshly conquered worlds', () => {
    expect(conquestContentmentStart()).toBeLessThan(CONTENTMENT_LOW_THRESHOLD)
  })
})

describe('contentment target and drift', () => {
  const stableCtx = {
    planets: [makePlanet({ id: 'home', owner: 'player', population: 500, maxPopulation: 5000 })],
    empireNetFood: 3,
    empireNetCredits: 2,
    mods: NO_MODS,
  }

  it('includes tithe levy in factor breakdown', () => {
    const planet = makePlanet({ id: 'home', owner: 'player' })
    const factors = getContentmentFactors(planet, { ...stableCtx, titheRate: 'heavy' })
    expect(factors.find((f) => f.id === 'tithe')).toMatchObject({ delta: -8 })
  })

  it('rises toward surplus and low crowding', () => {
    const planet = makePlanet({
      id: 'home',
      owner: 'player',
      population: 400,
      maxPopulation: 5000,
    })
    const target = getContentmentTarget(planet, stableCtx)
    expect(target).toBeGreaterThan(DEFAULT_CONTENTMENT)
  })

  it('falls when food and credits run short', () => {
    const planet = makePlanet({ id: 'home', owner: 'player', population: 4800, maxPopulation: 5000 })
    const ctx = {
      planets: [
        planet,
        makePlanet({ id: 'rival', owner: 'enemy', systemId: planet.systemId }),
      ],
      empireNetFood: -5,
      empireNetCredits: -3,
      mods: NO_MODS,
    }
    const target = getContentmentTarget(planet, ctx)
    expect(target).toBeLessThan(CONTENTMENT_LOW_THRESHOLD)
  })

  it('drifts one step per tick toward target', () => {
    expect(driftContentmentToward(50, 55)).toBe(50 + CONTENTMENT_DRIFT_PER_TICK)
    expect(driftContentmentToward(55, 50)).toBe(55 - CONTENTMENT_DRIFT_PER_TICK)
    expect(driftContentmentToward(40, 40)).toBe(40)
  })

  it('updates player worlds each tick', () => {
    const planet = makePlanet({ id: 'home', owner: 'player', contentment: 50 })
    const ctx = {
      planets: [planet],
      empireNetFood: 5,
      empireNetCredits: 3,
      mods: NO_MODS,
    }
    const patch = tickPlanetContentment(planet, ctx)
    expect(patch.contentment).toBeGreaterThan(50)
  })
})

describe('contentment labels, thresholds, and output', () => {
  it('maps values to labels', () => {
    expect(getContentmentLabel(80)).toBe('Content')
    expect(getContentmentLabel(60)).toBe('Stable')
    expect(getContentmentLabel(45)).toBe('Restless')
    expect(getContentmentLabel(20)).toBe('Unrest')
    expect(getContentmentLabel(5)).toBe('Riots')
  })

  it('applies modest production modifiers', () => {
    const high = makePlanet({ id: 'h', owner: 'player', contentment: CONTENTMENT_HIGH_THRESHOLD })
    const unrest = makePlanet({ id: 'u', owner: 'player', contentment: CONTENTMENT_LOW_THRESHOLD - 1 })
    const riots = makePlanet({ id: 'r', owner: 'player', contentment: CONTENTMENT_RIOTS_THRESHOLD - 1 })
    expect(contentmentProductionMult(high)).toBe(CONTENTMENT_HIGH_BONUS_MULT)
    expect(contentmentProductionMult(unrest)).toBe(CONTENTMENT_UNREST_PENALTY_MULT)
    expect(contentmentProductionMult(riots)).toBe(CONTENTMENT_RIOTS_PENALTY_MULT)
  })

  it('clamps drift boundaries', () => {
    expect(clampContentment(-3)).toBe(0)
    expect(clampContentment(120)).toBe(100)
  })
})