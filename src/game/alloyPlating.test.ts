import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ALLOY_PLATING_ALLOY_COST,
  ALLOY_PLATING_DAMAGE_TAKEN_MULT,
  applyAlloyPlatingDamage,
  canRefitAlloyPlating,
  getAlloyPlatingCost,
  normalizeFleetAlloyPlating,
} from './alloyPlating'
import {
  FLEET_BATTLE_DOCTRINE_ORDER,
  applyFleetBattleDoctrineDamage,
  resolveFleetBattleDamage,
} from './doctrine'
import { createInitialState } from './initialState'
import { applyFleetVeterancyDamage } from './veterancy'
import { makeResources } from './testFixtures'
import type { Resources } from './types'
import { useGameStore } from '../store/gameStore'

const XP_SAMPLES = [0, 3, 6, 10]
const DAMAGE_SAMPLES = [0, 1, 2, 7, 19, 40, 100, 333]

describe('alloy plating damage', () => {
  it('trims damage taken by 5%', () => {
    expect(ALLOY_PLATING_DAMAGE_TAKEN_MULT).toBe(0.95)
    expect(applyAlloyPlatingDamage(100, 'taken', true)).toBe(95)
    expect(applyAlloyPlatingDamage(40, 'taken', true)).toBe(38)
    expect(applyAlloyPlatingDamage(1, 'taken', true)).toBe(1)
    expect(applyAlloyPlatingDamage(0, 'taken', true)).toBe(0)
  })

  it('never touches damage dealt', () => {
    for (const value of DAMAGE_SAMPLES) {
      expect(applyAlloyPlatingDamage(value, 'dealt', true)).toBe(value)
    }
  })

  it('is exactly neutral when not fitted', () => {
    for (const value of [...DAMAGE_SAMPLES, 0.25, 3.7]) {
      expect(applyAlloyPlatingDamage(value, 'taken', false)).toBe(value)
      expect(applyAlloyPlatingDamage(value, 'dealt', false)).toBe(value)
    }
  })

  it('leaves resolveFleetBattleDamage unchanged when absent', () => {
    for (const doctrine of FLEET_BATTLE_DOCTRINE_ORDER) {
      for (const xp of XP_SAMPLES) {
        for (const value of DAMAGE_SAMPLES) {
          for (const [attacker, target] of [
            ['player', 'enemy'],
            ['enemy', 'player'],
            ['enemy', 'enemy'],
          ] as const) {
            expect(resolveFleetBattleDamage(value, attacker, target, doctrine, xp, false)).toBe(
              resolveFleetBattleDamage(value, attacker, target, doctrine, xp)
            )
          }
        }
      }
    }
  })

  it('composes after doctrine and veterancy on damage the armada takes', () => {
    for (const doctrine of FLEET_BATTLE_DOCTRINE_ORDER) {
      for (const xp of XP_SAMPLES) {
        for (const value of DAMAGE_SAMPLES) {
          const afterDoctrine = applyFleetBattleDoctrineDamage(value, 'taken', doctrine)
          const afterVeterancy = applyFleetVeterancyDamage(afterDoctrine, 'taken', xp)
          expect(resolveFleetBattleDamage(value, 'enemy', 'player', doctrine, xp, true)).toBe(
            applyAlloyPlatingDamage(afterVeterancy, 'taken', true)
          )
          expect(resolveFleetBattleDamage(value, 'enemy', 'player', doctrine, xp, true)).toBeLessThanOrEqual(
            resolveFleetBattleDamage(value, 'enemy', 'player', doctrine, xp, false)
          )
        }
      }
    }
  })

  it('does not change damage the armada deals or enemy-on-enemy fire', () => {
    for (const doctrine of FLEET_BATTLE_DOCTRINE_ORDER) {
      for (const value of DAMAGE_SAMPLES) {
        expect(resolveFleetBattleDamage(value, 'player', 'enemy', doctrine, 6, true)).toBe(
          resolveFleetBattleDamage(value, 'player', 'enemy', doctrine, 6, false)
        )
        expect(resolveFleetBattleDamage(value, 'enemy', 'enemy', doctrine, 6, true)).toBe(value)
      }
    }
  })

  it('matches known stacks with defensive doctrine and elite crews', () => {
    expect(resolveFleetBattleDamage(100, 'enemy', 'player', 'defensive', 10, true)).toBe(68)
    expect(resolveFleetBattleDamage(100, 'enemy', 'player', 'balanced', 0, true)).toBe(95)
    expect(resolveFleetBattleDamage(100, 'enemy', 'player', 'aggressive', 0, true)).toBe(109)
  })
})

describe('alloy plating refit', () => {
  const rich: Resources = makeResources({ minerals: 10, energy: 10, food: 10, credits: 10, alloys: 400 })

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useGameStore.setState({ ...createInitialState(), events: [], paused: false })
  })

  it('costs only alloys', () => {
    expect(getAlloyPlatingCost()).toEqual({
      minerals: 0,
      energy: 0,
      food: 0,
      credits: 0,
      alloys: ALLOY_PLATING_ALLOY_COST,
    })
    expect(canRefitAlloyPlating(rich, false)).toBe(true)
    expect(canRefitAlloyPlating({ ...rich, alloys: ALLOY_PLATING_ALLOY_COST - 1 }, false)).toBe(false)
    expect(canRefitAlloyPlating(rich, true)).toBe(false)
  })

  it('normalizes saved plating flags', () => {
    expect(normalizeFleetAlloyPlating(true)).toBe(true)
    expect(normalizeFleetAlloyPlating(undefined)).toBe(false)
    expect(normalizeFleetAlloyPlating('yes')).toBe(false)
  })

  it('starts unfitted and refits once, charging alloys', () => {
    expect(useGameStore.getState().fleetAlloyPlating).toBe(false)
    useGameStore.setState({ resources: { ...rich } })
    useGameStore.getState().refitAlloyPlating()
    const state = useGameStore.getState()
    expect(state.fleetAlloyPlating).toBe(true)
    expect(state.resources).toEqual({ ...rich, alloys: rich.alloys - ALLOY_PLATING_ALLOY_COST })
    expect(state.events[0].message).toMatch(/Alloy Plating refit complete/)

    useGameStore.getState().refitAlloyPlating()
    expect(useGameStore.getState().resources.alloys).toBe(rich.alloys - ALLOY_PLATING_ALLOY_COST)
  })

  it('refuses the refit without enough alloys', () => {
    useGameStore.setState({ resources: { ...rich, alloys: 20 } })
    useGameStore.getState().refitAlloyPlating()
    expect(useGameStore.getState().fleetAlloyPlating).toBe(false)
    expect(useGameStore.getState().resources.alloys).toBe(20)
  })
})
