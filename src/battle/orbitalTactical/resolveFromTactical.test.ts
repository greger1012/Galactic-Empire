import { describe, expect, it } from 'vitest'
import { resolveOrbitalFromTactical } from './resolveFromTactical'
import type { OrbitalTacticalState, VoidShipUnit } from './types'
import { getTechModifiers } from '../../game/research'
import { makeFleet } from '../../game/testFixtures'
import type { Fleet } from '../../game/types'

function voidShip(
  partial: Partial<VoidShipUnit> & Pick<VoidShipUnit, 'id' | 'team'>
): VoidShipUnit {
  return {
    label: partial.id,
    icon: '🚀',
    x: partial.x ?? 100,
    y: partial.y ?? 200,
    moveTargetX: null,
    moveTargetY: null,
    health: partial.health ?? 80,
    maxHealth: 80,
    damage: 12,
    range: 160,
    moveSpeed: 90,
    fireCooldown: 0,
    fireInterval: 0.5,
    shootTargetId: null,
    ...partial,
  }
}

function makeTactical(overrides: Partial<OrbitalTacticalState>): OrbitalTacticalState {
  return {
    active: true,
    width: 800,
    height: 480,
    planetName: 'Siege Target',
    enemyColor: '#f44',
    doctrine: 'balanced',
    fleetBattleDoctrine: 'balanced',
    fleetBattleXp: 0,
    fleetAlloyPlating: false,
    aegisHp: overrides.aegisHp ?? 20,
    aegisMaxHp: overrides.aegisMaxHp ?? 100,
    aegisX: 700,
    aegisY: 240,
    ships: overrides.ships ?? [voidShip({ id: 'ps-0', team: 'player' })],
    tracers: [],
    selectedUnitIds: [],
    dragSelect: null,
    paused: false,
    status: overrides.status ?? 'victory',
    initialPlayerCount: overrides.initialPlayerCount ?? 4,
    elapsed: 0,
    ...overrides,
  }
}

const EMPTY_FLEET: Fleet = makeFleet({ scout: 2 })

describe('resolveOrbitalFromTactical', () => {
  const mods = getTechModifiers([])

  it('returns repulsed outcome when tactical status is defeat', () => {
    const tactical = makeTactical({ status: 'defeat', aegisHp: 90, aegisMaxHp: 100 })
    const result = resolveOrbitalFromTactical(tactical, 60, EMPTY_FLEET, mods)
    expect(result.outcome).toBe('repulsed')
    expect(result.chronicle).toMatch(/driven back/)
    expect(result.legionDamageMult).toBeLessThan(1)
  })

  it('returns decisive outcome after a strong void victory', () => {
    const tactical = makeTactical({
      status: 'victory',
      aegisHp: 5,
      aegisMaxHp: 100,
      initialPlayerCount: 4,
      ships: [
        voidShip({ id: 'ps-0', team: 'player' }),
        voidShip({ id: 'ps-1', team: 'player' }),
        voidShip({ id: 'ps-2', team: 'player' }),
        voidShip({ id: 'ps-3', team: 'player' }),
      ],
    })
    const result = resolveOrbitalFromTactical(tactical, 50, EMPTY_FLEET, mods)
    expect(result.outcome).toBe('decisive')
    expect(result.defenseSuppression).toBeGreaterThan(0.35)
    expect(result.deploymentMult).toBeGreaterThan(1)
  })

  it('returns costly outcome when player survival is low but aegis fell', () => {
    const tactical = makeTactical({
      status: 'victory',
      aegisHp: 15,
      aegisMaxHp: 100,
      initialPlayerCount: 4,
      ships: [voidShip({ id: 'ps-0', team: 'player' })],
    })
    const result = resolveOrbitalFromTactical(tactical, 40, EMPTY_FLEET, mods)
    expect(result.outcome).toBe('costly')
    expect(result.fleetLossRate).toBeGreaterThan(0.15)
  })

  it('keeps contested outcome for moderate tactical wins', () => {
    const tactical = makeTactical({
      status: 'victory',
      aegisHp: 25,
      aegisMaxHp: 100,
      initialPlayerCount: 4,
      ships: [
        voidShip({ id: 'ps-0', team: 'player' }),
        voidShip({ id: 'ps-1', team: 'player' }),
      ],
    })
    const result = resolveOrbitalFromTactical(tactical, 45, EMPTY_FLEET, mods)
    expect(result.outcome).toBe('contested')
  })
})
