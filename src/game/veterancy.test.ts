import { describe, expect, it } from 'vitest'
import { DEFAULT_FLEET_BATTLE_DOCTRINE, resolveFleetBattleDamage } from './doctrine'
import {
  DEFAULT_FLEET_BATTLE_XP,
  applyFleetVeterancyDamage,
  battleXpDeltaForOutcome,
  computeFleetVeterancyPatch,
  getFleetVeterancyRank,
  getFleetVeterancyProgress,
  getNextFleetVeterancyRank,
  normalizeFleetBattleXp,
} from './veterancy'

describe('fleet veterancy ranks', () => {
  it('maps XP thresholds to the correct ranks', () => {
    expect(getFleetVeterancyRank(0).id).toBe('green')
    expect(getFleetVeterancyRank(2).id).toBe('green')
    expect(getFleetVeterancyRank(3).id).toBe('seasoned')
    expect(getFleetVeterancyRank(5).id).toBe('seasoned')
    expect(getFleetVeterancyRank(6).id).toBe('veteran')
    expect(getFleetVeterancyRank(9).id).toBe('veteran')
    expect(getFleetVeterancyRank(10).id).toBe('elite')
    expect(getFleetVeterancyRank(25).id).toBe('elite')
  })

  it('reports progress toward the next rank', () => {
    expect(getFleetVeterancyProgress(0).xpToNextRank).toBe(3)
    expect(getFleetVeterancyProgress(2).xpToNextRank).toBe(1)
    expect(getFleetVeterancyProgress(9).xpToNextRank).toBe(1)
    expect(getNextFleetVeterancyRank(10)).toBeNull()
  })

  it('applies rank multipliers to combat damage', () => {
    expect(applyFleetVeterancyDamage(100, 'dealt', 0)).toBe(100)
    expect(applyFleetVeterancyDamage(100, 'dealt', 3)).toBe(105)
    expect(applyFleetVeterancyDamage(100, 'dealt', 6)).toBe(110)
    expect(applyFleetVeterancyDamage(100, 'taken', 6)).toBe(95)
    expect(applyFleetVeterancyDamage(100, 'dealt', 10)).toBe(115)
    expect(applyFleetVeterancyDamage(100, 'taken', 10)).toBe(90)
  })

  it('never floors positive chip damage to zero for Veteran and Elite taken mults', () => {
    expect(applyFleetVeterancyDamage(1, 'taken', 6)).toBe(1)
    expect(applyFleetVeterancyDamage(1, 'taken', 10)).toBe(1)
    expect(applyFleetVeterancyDamage(1, 'dealt', 6)).toBe(1)
    expect(applyFleetVeterancyDamage(1, 'dealt', 10)).toBe(1)
  })

  it('keeps Green + Balanced damage identical to legacy combat math', () => {
    const samples = [0, 0.25, 3.7, 14, 100]
    for (const sample of samples) {
      expect(
        resolveFleetBattleDamage(
          sample,
          'player',
          'enemy',
          DEFAULT_FLEET_BATTLE_DOCTRINE,
          DEFAULT_FLEET_BATTLE_XP
        )
      ).toBe(sample)
      expect(
        resolveFleetBattleDamage(
          sample,
          'enemy',
          'player',
          DEFAULT_FLEET_BATTLE_DOCTRINE,
          DEFAULT_FLEET_BATTLE_XP
        )
      ).toBe(sample)
    }
  })
})

describe('fleet battle XP changes', () => {
  const fleetAlive = { scout: 2, frigate: 1, destroyer: 0, carrier: 0, battleship: 0 }
  const fleetWiped = { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }

  it('grants and clamps XP for victories and defeats', () => {
    expect(battleXpDeltaForOutcome('victory', false)).toBe(1)
    expect(battleXpDeltaForOutcome('victory', true)).toBe(2)
    expect(battleXpDeltaForOutcome('defeat', false)).toBe(-2)

    const win = computeFleetVeterancyPatch(1, 'victory', false, fleetAlive)
    expect(win.fleetBattleXp).toBe(2)
    expect(win.rankChangeMessage).toBeNull()

    const promoted = computeFleetVeterancyPatch(2, 'victory', true, fleetAlive)
    expect(promoted.fleetBattleXp).toBe(4)
    expect(promoted.rankChangeMessage).toMatch(/Seasoned/)

    const loss = computeFleetVeterancyPatch(1, 'defeat', false, fleetAlive)
    expect(loss.fleetBattleXp).toBe(0)

    const floored = computeFleetVeterancyPatch(1, 'defeat', false, fleetAlive)
    expect(floored.fleetBattleXp).toBe(0)
  })

  it('resets XP when the fleet is wiped out and logs a demotion', () => {
    const wipe = computeFleetVeterancyPatch(8, 'victory', false, fleetWiped)
    expect(wipe.fleetBattleXp).toBe(0)
    expect(wipe.rankChangeMessage).toMatch(/Green/)
  })

  it('normalizes invalid save XP to zero', () => {
    expect(normalizeFleetBattleXp(undefined)).toBe(0)
    expect(normalizeFleetBattleXp(-4)).toBe(0)
    expect(normalizeFleetBattleXp(4.9)).toBe(4)
  })
})