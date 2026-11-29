import { describe, expect, it } from 'vitest'
import {
  getSurvivalRatio,
  selectUnits,
  updateBattle,
} from './battleLogic'
import type { BattleState, BattleUnit } from './types'
import { DEFAULT_SQUAD_COOLDOWNS } from './abilities'

function makeUnit(partial: Partial<BattleUnit> & Pick<BattleUnit, 'id' | 'team'>): BattleUnit {
  return {
    archetype: partial.team === 'player' ? 'legionLine' : 'hostileLine',
    label: partial.id,
    x: partial.x ?? 120,
    y: partial.y ?? 120,
    moveTargetX: null,
    moveTargetY: null,
    health: partial.health ?? 100,
    maxHealth: 100,
    damage: 15,
    range: 220,
    moveSpeed: 80,
    fireCooldown: 0,
    fireInterval: 0.6,
    state: partial.state ?? 'idle',
    stateTimer: 0,
    facing: 0,
    animFrame: 0,
    shootTargetId: null,
    squadIndex: 0,
    holdPosition: false,
    suppressedTimer: 0,
    grenadeCooldown: 0,
    coverLevel: 'none',
    pendingGrenade: null,
    suppressiveFireTimer: 0,
    ...partial,
  }
}

function makeBattle(overrides: Partial<BattleState>): BattleState {
  return {
    active: true,
    planetId: 'test-planet',
    planetName: 'Test World',
    planetType: 'terran',
    hostileRosterName: 'Hostiles',
    enemyColor: '#e55',
    playerSuppressionMult: 1,
    fleetBattleDoctrine: 'balanced',
    fleetBattleXp: 0,
    fleetAlloyPlating: false,
    status: 'active',
    paused: false,
    units: [],
    tracers: [],
    explosions: [],
    covers: [],
    selectedUnitIds: [],
    hoveredUnitId: null,
    dragSelect: null,
    activeAbility: 'none',
    squadCooldowns: { ...DEFAULT_SQUAD_COOLDOWNS },
    initialPlayerCount: 4,
    elapsed: 0,
    width: 960,
    height: 540,
    ...overrides,
  }
}

describe('ground battle resolution', () => {
  it('computes legion survival ratio from living player units', () => {
    const state = makeBattle({
      initialPlayerCount: 5,
      units: [
        makeUnit({ id: 'p1', team: 'player' }),
        makeUnit({ id: 'p2', team: 'player', state: 'dead', health: 0 }),
        makeUnit({ id: 'p3', team: 'player', state: 'dying', health: 0 }),
        makeUnit({ id: 'e1', team: 'enemy' }),
      ],
    })
    expect(getSurvivalRatio(state)).toBe(0.2)
  })

  it('marks victory when no hostile units remain alive', () => {
    const state = makeBattle({
      units: [
        makeUnit({ id: 'p1', team: 'player' }),
        makeUnit({ id: 'e1', team: 'enemy', state: 'dead', health: 0 }),
      ],
    })
    const next = updateBattle(state, 0.05)
    expect(next.status).toBe('victory')
  })

  it('marks defeat when all player legions are gone', () => {
    const state = makeBattle({
      units: [
        makeUnit({ id: 'p1', team: 'player', state: 'dead', health: 0 }),
        makeUnit({ id: 'e1', team: 'enemy' }),
      ],
    })
    const next = updateBattle(state, 0.05)
    expect(next.status).toBe('defeat')
  })

  it('does not advance battle logic while paused', () => {
    const state = makeBattle({
      paused: true,
      elapsed: 2,
      units: [makeUnit({ id: 'p1', team: 'player' }), makeUnit({ id: 'e1', team: 'enemy' })],
    })
    const next = updateBattle(state, 1)
    expect(next.elapsed).toBe(2)
    expect(next.status).toBe('active')
  })

  it('clears active ability when issuing a new selection', () => {
    const state = makeBattle({
      activeAbility: 'grenade',
      units: [makeUnit({ id: 'p1', team: 'player' })],
    })
    const next = selectUnits(state, ['p1'])
    expect(next.activeAbility).toBe('none')
    expect(next.selectedUnitIds).toEqual(['p1'])
  })
})
