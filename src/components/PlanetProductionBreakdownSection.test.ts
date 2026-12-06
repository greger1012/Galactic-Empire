import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, beforeEach } from 'vitest'
import { PlanetProductionBreakdownSection } from './PlanetProductionBreakdownSection'
import { useGameStore } from '../store/gameStore'
import { createInitialState } from '../game/initialState'

describe('PlanetProductionBreakdownSection', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders collapsed production breakdown for the homeworld', () => {
    const state = useGameStore.getState()
    const homeworld = state.planets.find((planet) => planet.owner === 'player')
    expect(homeworld).toBeDefined()
    useGameStore.setState({ selectedPlanetId: homeworld!.id })

    const html = renderToStaticMarkup(
      createElement(PlanetProductionBreakdownSection, { planetId: homeworld!.id })
    )

    expect(html).toContain('data-testid="planet-production-breakdown"')
    expect(html).toContain('Production breakdown')
    expect(html).not.toContain('open')
    expect(html).toContain('Net per cycle')
  })

  it('renders nothing for enemy worlds', () => {
    const state = useGameStore.getState()
    const enemy = state.planets.find((planet) => planet.owner === 'enemy')
    expect(enemy).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(PlanetProductionBreakdownSection, { planetId: enemy!.id })
    )

    expect(html).toBe('')
  })
})