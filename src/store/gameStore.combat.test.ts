import { beforeEach, describe, expect, it, vi } from 'vitest'
import { OCCUPATION_UNREST_CYCLES } from '../game/conquestReprisal'
import { getTotalShips } from '../game/engine'
import { makePlanet } from '../game/testFixtures'
import type { Fleet } from '../game/types'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

const TEST_FLEET: Fleet = { scout: 10, frigate: 4, destroyer: 2, carrier: 0, battleship: 0 }

describe('gameStore combat actions', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useGameStore.getState().resetGame()
    useBattleStore.getState().endBattle()
    useGameStore.setState({ fleet: { ...TEST_FLEET } })
  })

  it('applies 35% fleet casualties on strategic retreat', () => {
    const before = { ...useGameStore.getState().fleet }
    useGameStore.getState().retreatBattle('kryll-prime')
    const after = useGameStore.getState().fleet
    expect(getTotalShips(after)).toBeLessThan(getTotalShips(before))
    expect(after.scout).toBe(Math.max(0, before.scout - Math.floor(before.scout * 0.35)))
    const lastEvent = useGameStore.getState().events[0]
    expect(lastEvent.type).toBe('warning')
    expect(lastEvent.message).toMatch(/Strategic withdrawal/)
  })

  it('applies heavier 75% fleet casualties when the assault fails', () => {
    const before = { ...useGameStore.getState().fleet }
    useGameStore.getState().failBattle('kryll-prime')
    const after = useGameStore.getState().fleet
    expect(after.destroyer).toBe(Math.max(0, before.destroyer - Math.floor(before.destroyer * 0.75)))
    expect(useGameStore.getState().events[0].message).toMatch(/annihilated/)
  })

  it('transfers conquered world to the player with occupation unrest', () => {
    const enemy = makePlanet({
      id: 'conquest-target',
      name: 'Ashhold',
      owner: 'enemy',
      defenseRating: 28,
      enemyFaction: 'kryll',
    })
    useGameStore.setState({ planets: [enemy] })
    useGameStore.getState().completeBattle('conquest-target', 1)

    const conquered = useGameStore.getState().planets.find((p) => p.id === 'conquest-target')
    expect(conquered?.owner).toBe('player')
    expect(conquered?.enemyFaction).toBeUndefined()
    expect(conquered?.occupationUnrest).toBe(OCCUPATION_UNREST_CYCLES)
    const messages = useGameStore.getState().events.map((e) => e.message)
    expect(messages.some((m) => /Mandate secured/.test(m))).toBe(true)
  })

  it('deducts orbital losses from the armada and logs the engagement', () => {
    useGameStore.getState().applyOrbitalEngagementResult(
      { frigate: 2, destroyer: 1 },
      {
        attackScore: 80,
        defenseScore: 40,
        marginRatio: 1.4,
        outcome: 'decisive',
        defenseSuppression: 0.3,
        deploymentMult: 1.1,
        legionDamageMult: 1.05,
        fleetLossRate: 0.1,
        chronicle: 'Test chronicle.',
      },
      'Ashhold',
      'ashhold'
    )
    const fleet = useGameStore.getState().fleet
    expect(fleet.frigate).toBe(TEST_FLEET.frigate - 2)
    expect(fleet.destroyer).toBe(TEST_FLEET.destroyer - 1)
    expect(useGameStore.getState().events[0].message).toMatch(/Decisive void victory/)
  })

  it('charges a lighter toll when orbital approach is cancelled', () => {
    const before = useGameStore.getState().fleet.scout
    useGameStore.getState().cancelOrbitalApproach()
    const after = useGameStore.getState().fleet.scout
    expect(after).toBe(Math.max(0, before - Math.floor(before * 0.12)))
  })
})