import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getOrbitalFleetLosses,
  getOrbitalShipRoles,
  resolveOrbitalEngagement,
} from './orbitalEngagement'
import { getTechModifiers } from '../game/research'
import { makeFleet } from '../game/testFixtures'
import type { Fleet } from '../game/types'

describe('orbital fleet roles and engagement', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('weights destroyer hulls toward orbital attack projection', () => {
    const light: Fleet = makeFleet({ scout: 8 })
    const heavy: Fleet = makeFleet({ destroyer: 4 })
    const mods = getTechModifiers([])
    const lightRoles = getOrbitalShipRoles(light, mods)
    const heavyRoles = getOrbitalShipRoles(heavy, mods)
    expect(heavyRoles.orbitalAttack).toBeGreaterThan(lightRoles.orbitalAttack)
    expect(heavyRoles.destroyerBonus).toBeGreaterThan(0)
  })

  it('applies frigate screening to reduce fleet loss rate ceiling', () => {
    const mods = getTechModifiers([])
    const screened: Fleet = makeFleet({ frigate: 12 })
    const bare: Fleet = makeFleet({ scout: 12 })
    vi.spyOn(Math, 'random').mockReturnValue(0.5)

    const screenedResult = resolveOrbitalEngagement(screened, 40, 'balanced', mods)
    const bareResult = resolveOrbitalEngagement(bare, 40, 'balanced', mods)
    expect(screenedResult.fleetLossRate).toBeLessThanOrEqual(bareResult.fleetLossRate)
  })

  it('classifies a lopsided exchange as decisive when attack margin is high', () => {
    const mods = getTechModifiers([])
    const armada: Fleet = makeFleet({ frigate: 4, destroyer: 12, carrier: 2 })
    const random = vi.spyOn(Math, 'random')
    random.mockReturnValueOnce(0).mockReturnValueOnce(0)

    const result = resolveOrbitalEngagement(armada, 12, 'lanceBarrage', mods)
    expect(result.outcome).toBe('decisive')
    expect(result.defenseSuppression).toBeGreaterThan(0.2)
    expect(result.deploymentMult).toBeGreaterThan(1)
  })

  it('classifies a failed orbital phase as repulsed when defense dominates', () => {
    const mods = getTechModifiers([])
    const weak: Fleet = makeFleet({ scout: 1 })
    const random = vi.spyOn(Math, 'random')
    random.mockReturnValueOnce(0).mockReturnValueOnce(1)

    const result = resolveOrbitalEngagement(weak, 120, 'balanced', mods)
    expect(result.outcome).toBe('repulsed')
    expect(result.legionDamageMult).toBeLessThan(1)
  })

  it('void screen doctrine reduces repulsed-exchange fleet loss rate vs lance barrage', () => {
    const mods = getTechModifiers([])
    const weak: Fleet = makeFleet({ scout: 1 })
    const random = vi.spyOn(Math, 'random')
    random.mockReturnValueOnce(0).mockReturnValueOnce(1)
    const lance = resolveOrbitalEngagement(weak, 120, 'lanceBarrage', mods)
    random.mockReturnValueOnce(0).mockReturnValueOnce(1)
    const screened = resolveOrbitalEngagement(weak, 120, 'voidScreens', mods)
    expect(lance.outcome).toBe('repulsed')
    expect(screened.outcome).toBe('repulsed')
    expect(screened.fleetLossRate).toBeLessThan(lance.fleetLossRate)
  })

  it('applies loss rate to ship counts with stochastic rounding', () => {
    const fleet: Fleet = makeFleet({ frigate: 10, destroyer: 10 })
    vi.spyOn(Math, 'random').mockReturnValue(1)
    const losses = getOrbitalFleetLosses(fleet, 0.2)
    expect((losses.frigate ?? 0) + (losses.destroyer ?? 0)).toBeGreaterThan(0)
    expect((losses.frigate ?? 0)).toBeLessThanOrEqual(fleet.frigate)
  })
})