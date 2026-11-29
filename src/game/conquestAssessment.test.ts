import { describe, expect, it } from 'vitest'
import {
  getEffectiveAegis,
  getSystemGarrisonBonus,
  suggestOrbitalDoctrine,
} from './conquestAssessment'
import { getTechModifiers } from './research'
import type { Fleet } from './types'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import { makeEnemySibling, makePlanet } from './testFixtures'

describe('conquest aegis and garrison web', () => {
  const target = makePlanet({
    id: 'target',
    owner: 'enemy',
    defenseRating: 30,
    systemId: FOUNDING_SYSTEM_ID,
  })

  function siblings(count: number) {
    return Array.from({ length: count }, (_, i) =>
      makeEnemySibling(`sib-${i}`, 'kryll', 20)
    )
  }

  it('adds +4 aegis per contested sibling world', () => {
    const bonus = getSystemGarrisonBonus(
      [target, ...siblings(3)],
      FOUNDING_SYSTEM_ID,
      target.id
    )
    expect(bonus).toBe(12)
  })

  it('caps garrison web bonus at +24', () => {
    const bonus = getSystemGarrisonBonus(
      [target, ...siblings(8)],
      FOUNDING_SYSTEM_ID,
      target.id
    )
    expect(bonus).toBe(24)
  })

  it('combines base aegis with garrison bonus', () => {
    const planets = [target, ...siblings(2)]
    expect(getEffectiveAegis(target, planets)).toBe(30 + 8)
  })

  it('ignores player-held siblings for garrison bonus', () => {
    const playerHeld = makePlanet({ id: 'ally', owner: 'player' })
    const bonus = getSystemGarrisonBonus(
      [target, playerHeld, ...siblings(1)],
      FOUNDING_SYSTEM_ID,
      target.id
    )
    expect(bonus).toBe(4)
  })
})

describe('orbital doctrine recommendations', () => {
  const mods = getTechModifiers([])

  it('recommends screened approach when projection is weak but scouts are plentiful', () => {
    const fleet: Fleet = { scout: 8, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }
    const { doctrine } = suggestOrbitalDoctrine(fleet, 200, mods)
    expect(doctrine).toBe('voidScreens')
  })

  it('recommends lance barrage when destroyers can overpower local aegis', () => {
    const fleet: Fleet = { scout: 0, frigate: 2, destroyer: 6, carrier: 0, battleship: 0 }
    const { doctrine } = suggestOrbitalDoctrine(fleet, 40, mods)
    expect(doctrine).toBe('lanceBarrage')
  })

  it('favors balanced doctrine when carriers can deploy after a close win', () => {
    const fleet: Fleet = { scout: 2, frigate: 2, destroyer: 1, carrier: 3, battleship: 0 }
    const { doctrine } = suggestOrbitalDoctrine(fleet, 90, mods)
    expect(doctrine).toBe('balanced')
  })
})