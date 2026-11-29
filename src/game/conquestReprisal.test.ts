import { describe, expect, it } from 'vitest'
import {
  OCCUPATION_PRODUCTION_MULT,
  getPacificationProgressPercent,
  getPacificationStabilizeCost,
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