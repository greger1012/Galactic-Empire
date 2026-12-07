import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, beforeEach } from 'vitest'
import { PlanetContentmentBreakdownSection } from './PlanetContentmentBreakdownSection'
import { useGameStore } from '../store/gameStore'
import { createInitialState } from '../game/initialState'

describe('PlanetContentmentBreakdownSection', () => {
  beforeEach(() => {
    useGameStore.setState(createInitialState())
  })

  it('renders collapsed contentment breakdown for the homeworld', () => {
    const state = useGameStore.getState()
    const homeworld = state.planets.find((planet) => planet.owner === 'player')
    expect(homeworld).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(PlanetContentmentBreakdownSection, { planetId: homeworld!.id })
    )

    expect(html).toContain('data-testid="planet-contentment-breakdown"')
    expect(html).toContain('Contentment breakdown')
    expect(html).not.toContain('open')
    expect(html).toContain('Drift target')
  })

  it('renders nothing for enemy worlds', () => {
    const state = useGameStore.getState()
    const enemy = state.planets.find((planet) => planet.owner === 'enemy')
    expect(enemy).toBeDefined()

    const html = renderToStaticMarkup(
      createElement(PlanetContentmentBreakdownSection, { planetId: enemy!.id })
    )

    expect(html).toBe('')
  })
})