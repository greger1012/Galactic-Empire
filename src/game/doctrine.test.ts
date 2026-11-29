import { describe, expect, it } from 'vitest'
import {
  DEFAULT_FLEET_BATTLE_DOCTRINE,
  applyFleetBattleDoctrineDamage,
  normalizeFleetBattleDoctrine,
  resolveFleetBattleDamage,
} from './doctrine'

describe('fleet battle doctrine damage', () => {
  const sample = 100

  it('leaves damage unchanged for balanced doctrine', () => {
    expect(applyFleetBattleDoctrineDamage(sample, 'dealt', 'balanced')).toBe(sample)
    expect(applyFleetBattleDoctrineDamage(sample, 'taken', 'balanced')).toBe(sample)
    expect(resolveFleetBattleDamage(sample, 'player', 'enemy', 'balanced')).toBe(sample)
    expect(resolveFleetBattleDamage(sample, 'enemy', 'player', 'balanced')).toBe(sample)
  })

  it('returns the exact input for balanced doctrine at zero, fractional, and integer damage', () => {
    for (const value of [0, 0.25, 3.7, 14]) {
      expect(applyFleetBattleDoctrineDamage(value, 'dealt', 'balanced')).toBe(value)
      expect(applyFleetBattleDoctrineDamage(value, 'taken', 'balanced')).toBe(value)
    }
  })

  it('keeps zero damage at zero for aggressive and defensive doctrines', () => {
    expect(applyFleetBattleDoctrineDamage(0, 'dealt', 'aggressive')).toBe(0)
    expect(applyFleetBattleDoctrineDamage(0, 'taken', 'aggressive')).toBe(0)
    expect(applyFleetBattleDoctrineDamage(0, 'dealt', 'defensive')).toBe(0)
    expect(applyFleetBattleDoctrineDamage(0, 'taken', 'defensive')).toBe(0)
    expect(resolveFleetBattleDamage(0, 'player', 'enemy', 'aggressive')).toBe(0)
    expect(resolveFleetBattleDamage(0, 'enemy', 'player', 'defensive')).toBe(0)
  })

  it('boosts dealt and taken damage for aggressive doctrine', () => {
    expect(applyFleetBattleDoctrineDamage(sample, 'dealt', 'aggressive')).toBe(115)
    expect(applyFleetBattleDoctrineDamage(sample, 'taken', 'aggressive')).toBe(115)
    expect(resolveFleetBattleDamage(40, 'player', 'enemy', 'aggressive')).toBe(46)
    expect(resolveFleetBattleDamage(40, 'enemy', 'player', 'aggressive')).toBe(46)
  })

  it('reduces dealt and taken damage for defensive doctrine', () => {
    expect(applyFleetBattleDoctrineDamage(sample, 'dealt', 'defensive')).toBe(85)
    expect(applyFleetBattleDoctrineDamage(sample, 'taken', 'defensive')).toBe(80)
    expect(resolveFleetBattleDamage(40, 'player', 'enemy', 'defensive')).toBe(34)
    expect(resolveFleetBattleDamage(40, 'enemy', 'player', 'defensive')).toBe(32)
  })

  it('ignores doctrine when neither side is the player', () => {
    expect(resolveFleetBattleDamage(50, 'enemy', 'enemy', 'aggressive')).toBe(50)
  })
})

describe('fleet battle doctrine save normalization', () => {
  it('defaults missing or invalid values to balanced', () => {
    expect(normalizeFleetBattleDoctrine(undefined)).toBe(DEFAULT_FLEET_BATTLE_DOCTRINE)
    expect(normalizeFleetBattleDoctrine('lanceBarrage')).toBe(DEFAULT_FLEET_BATTLE_DOCTRINE)
    expect(normalizeFleetBattleDoctrine('defensive')).toBe('defensive')
  })
})