import { describe, expect, it } from 'vitest'
import {
  getEffectiveAegis,
  getSystemGarrisonBonus,
} from './conquestAssessment'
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