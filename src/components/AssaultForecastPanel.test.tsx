import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AssaultForecastPanel } from './AssaultForecastPanel'

vi.mock('../store/gameStore', () => {
  const fleet = { scout: 2, frigate: 1, destroyer: 0, carrier: 0, battleship: 0 }
  return {
    useGameStore: (selector: (s: unknown) => unknown) =>
      selector({
        planets: [
          { id: 'terra-prime', owner: 'player', type: 'terran', systemId: 'helios-corridor' },
          {
            id: 'kryll-prime',
            owner: 'enemy',
            type: 'volcanic',
            systemId: 'helios-corridor',
            defenseRating: 22,
            enemyFaction: 'kryll',
          },
        ],
        fleet,
        research: { researched: [] },
        warWeariness: 5,
        fleetBattleDoctrine: 'balanced',
        fleetBattleXp: 0,
        fleetAlloyPlating: false,
      }),
    useTechModifiers: () => ({
      fleetPowerMult: 1,
      legionDamageMult: 1,
      legionHealthBonus: 0,
      legionSpeedMult: 1,
      suppressionMult: 1,
      populationCapMult: 1,
    }),
    useFleetPower: () => 18,
  }
})

describe('AssaultForecastPanel', () => {
  it('renders forecast summary for an enemy target', () => {
    const html = renderToStaticMarkup(<AssaultForecastPanel planetId="kryll-prime" />)
    expect(html).toContain('data-testid="assault-forecast"')
    expect(html).toContain('Assault forecast')
    expect(html).toContain('estimated mandate success')
    expect(html).toContain('War weariness')
  })
})