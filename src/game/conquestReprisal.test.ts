import { describe, expect, it } from 'vitest'
import {
  OCCUPATION_PRODUCTION_MULT,
  applyConquestReprisal,
  getPacificationProgressPercent,
  getPacificationStabilizeCost,
  getReprisalChance,
  occupationProductionMult,
} from './conquestReprisal'
import { makePlanet } from './testFixtures'

describe('pacification and occupation output', () => {
  it('leaves output unchanged on pacified player worlds', () => {
    const planet = makePlanet({ id: 'p1', owner: 'player', occupationUnrest: 0 })
    expect(occupationProductionMult(planet)).toBe(1)
  })

  it('reduces output while occupation unrest remains', () => {
    const planet = makePlanet({ id: 'p2', owner: 'player', occupationUnrest: 2 })
    expect(occupationProductionMult(planet)).toBe(OCCUPATION_PRODUCTION_MULT)
  })

  it('does not penalize enemy worlds', () => {
    const planet = makePlanet({ id: 'p3', owner: 'enemy', occupationUnrest: 5 })
    expect(occupationProductionMult(planet)).toBe(1)
  })

  it('tracks pacification progress from unrest cycles', () => {
    const midway = makePlanet({ id: 'p4', owner: 'player', occupationUnrest: 3 })
    expect(getPacificationProgressPercent(midway)).toBe(40)
    const complete = makePlanet({ id: 'p5', owner: 'player', occupationUnrest: 0 })
    expect(getPacificationProgressPercent(complete)).toBe(100)
  })

  it('scales stabilization edict cost with unrest remaining', () => {
    expect(getPacificationStabilizeCost(5)).toBe(18 + 5 * 10)
    expect(getPacificationStabilizeCost(1)).toBe(28)
  })
})

describe('conquest reprisal reactions', () => {
  it('derives reprisal chance from faction aggression', () => {
    expect(getReprisalChance('kryll')).toBeGreaterThan(0.28)
    expect(getReprisalChance('unknown-faction')).toBe(0)
  })

  it('leaves sibling worlds unchanged when reprisal roll fails', () => {
    const conquered = makePlanet({
      id: 'fallen',
      name: 'Fallen',
      owner: 'enemy',
      enemyFaction: 'kryll',
    })
    const sibling = makePlanet({
      id: 'holdout',
      name: 'Holdout',
      owner: 'enemy',
      enemyFaction: 'kryll',
      defenseRating: 30,
    })
    const result = applyConquestReprisal([conquered, sibling], conquered, 1)
    expect(result.planets.find((p) => p.id === 'holdout')?.defenseRating).toBe(30)
    expect(result.events).toHaveLength(0)
  })

  it('boosts a sibling garrison when reprisal triggers', () => {
    const conquered = makePlanet({
      id: 'fallen',
      name: 'Fallen',
      owner: 'enemy',
      enemyFaction: 'kryll',
    })
    const sibling = makePlanet({
      id: 'holdout',
      name: 'Holdout',
      owner: 'enemy',
      enemyFaction: 'kryll',
      defenseRating: 30,
    })
    let boosted = false
    let tick = 0
    for (tick = 0; tick < 5000 && !boosted; tick++) {
      const result = applyConquestReprisal([conquered, sibling], conquered, tick)
      if (result.events.length > 0) {
        boosted = true
        expect(result.planets.find((p) => p.id === 'holdout')!.defenseRating).toBeGreaterThan(30)
        expect(result.events[0].message).toMatch(/reprisal/)
      }
    }
    expect(boosted).toBe(true)
  })
})