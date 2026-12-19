import { describe, expect, it } from 'vitest'
import { createInitialState } from './initialState'
import {
  EMPTY_TUTORIAL_SESSION,
  canAutoAdvanceTutorialStep,
  isTutorialStepComplete,
} from './tutorialProgress'
import { isTutorialRegionVisible } from './tutorialUi'
import { DEFAULT_TUTORIAL } from './tutorial'

describe('tutorialProgress', () => {
  it('tracks stockpile engagement via session signals', () => {
    const state = createInitialState()
    expect(isTutorialStepComplete('stockpile', state, EMPTY_TUTORIAL_SESSION)).toBe(false)
    expect(
      isTutorialStepComplete('stockpile', state, { ...EMPTY_TUTORIAL_SESSION, stockpileViewed: true })
    ).toBe(true)
    expect(canAutoAdvanceTutorialStep('takeCommand', state, EMPTY_TUTORIAL_SESSION)).toBe(false)
  })

  it('detects homeworld infrastructure upgrades', () => {
    const state = createInitialState()
    expect(isTutorialStepComplete('developWorld', state, EMPTY_TUTORIAL_SESSION)).toBe(false)
    const home = state.planets.find((p) => p.id === 'terra-prime')!
    home.buildings = home.buildings.map((b) =>
      b.type === 'extractionHub' ? { ...b, level: 2 } : b
    )
    expect(isTutorialStepComplete('developWorld', state, EMPTY_TUTORIAL_SESSION)).toBe(true)
  })

  it('progresses research, fleet, map, and ledger milestones', () => {
    const state = createInitialState()
    state.research.current = 'deepStrata'
    expect(isTutorialStepComplete('beginInquiry', state, EMPTY_TUTORIAL_SESSION)).toBe(true)

    state.shipyardBuild.queue = [
      {
        id: 'q1',
        shipType: 'frigate',
        paidCost: { minerals: 0, energy: 0, food: 0, credits: 0, alloys: 0 },
      },
    ]
    expect(isTutorialStepComplete('commissionHull', state, EMPTY_TUTORIAL_SESSION)).toBe(true)

    state.selectedPlanetId = 'kryll-prime'
    expect(isTutorialStepComplete('chartStars', state, EMPTY_TUTORIAL_SESSION)).toBe(true)

    expect(
      isTutorialStepComplete('imperialLedger', state, {
        ...EMPTY_TUTORIAL_SESSION,
        ledgerOpened: true,
      })
    ).toBe(true)
  })
})

describe('tutorialUi progressive disclosure', () => {
  it('hides advanced regions until the matching step', () => {
    const early = { ...DEFAULT_TUTORIAL, stepIndex: 0 }
    expect(isTutorialRegionVisible('research-panel', early)).toBe(false)
    expect(isTutorialRegionVisible('galaxy-panel', early)).toBe(false)
    expect(isTutorialRegionVisible('trade-exchange', early)).toBe(false)

    const mid = { ...DEFAULT_TUTORIAL, stepIndex: 4 }
    expect(isTutorialRegionVisible('research-panel', mid)).toBe(true)
    expect(isTutorialRegionVisible('fleet-panel', mid)).toBe(true)
    expect(isTutorialRegionVisible('galaxy-panel', mid)).toBe(true)
    expect(isTutorialRegionVisible('header-ledger', mid)).toBe(false)

    const fleetStep = { ...DEFAULT_TUTORIAL, stepIndex: 3 }
    expect(isTutorialRegionVisible('trade-exchange', fleetStep)).toBe(true)

    const late = { ...DEFAULT_TUTORIAL, stepIndex: 5 }
    expect(isTutorialRegionVisible('header-ledger', late)).toBe(true)
    expect(isTutorialRegionVisible('mandate-guide', late)).toBe(false)

    const done = { completed: true, stepIndex: 0 }
    expect(isTutorialRegionVisible('mandate-guide', done)).toBe(true)
    expect(isTutorialRegionVisible('merchant-guild', done)).toBe(true)
  })
})