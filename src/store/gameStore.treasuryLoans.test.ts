import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computeLoanOffer } from '../game/treasuryLoans'
import { createInitialState } from '../game/initialState'
import { playerPlanetWithBuildings } from '../game/testFixtures'
import { useBattleStore } from './battleStore'
import { useGameStore } from './gameStore'

function loanTestState() {
  const initial = createInitialState()
  initial.tutorial.completed = true
  return {
    ...initial,
    paused: false,
    planets: [
      playerPlanetWithBuildings([{ type: 'commandCenter', level: 2 }], {
        id: 'home',
        name: 'Test Home',
      }),
    ],
    fleet: { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
    events: [],
    tickCount: 0,
    research: { researched: [], current: null, progress: 0 },
    resources: { minerals: 100, energy: 100, food: 100, credits: 5, alloys: 0 },
  }
}

describe('gameStore treasury loans', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    })
    useBattleStore.getState().endBattle()
    useGameStore.setState(loanTestState())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('credits principal when taking a loan', () => {
    const before = useGameStore.getState().resources.credits
    useGameStore.getState().takeTreasuryLoan(200)
    const after = useGameStore.getState()
    expect(after.resources.credits).toBe(before + 200)
    expect(after.treasuryLoan?.principal).toBe(200)
    expect(after.treasuryLoan?.remainingBalance).toBe(computeLoanOffer(200).totalRepayment)
  })

  it('repays installment over a full tick when credits allow', () => {
    useGameStore.getState().takeTreasuryLoan(200)
    const offer = computeLoanOffer(200)
    useGameStore.setState({
      resources: {
        ...useGameStore.getState().resources,
        credits: offer.installmentPerCycle + 20,
      },
    })
    const balanceBefore = useGameStore.getState().treasuryLoan!.remainingBalance
    useGameStore.getState().advanceTick()
    const after = useGameStore.getState()
    expect(after.treasuryLoan?.remainingBalance).toBe(
      balanceBefore - offer.installmentPerCycle
    )
  })

  it('clears loan on early repayment', () => {
    useGameStore.getState().takeTreasuryLoan(200)
    const balance = useGameStore.getState().treasuryLoan!.remainingBalance
    useGameStore.setState({
      resources: { ...useGameStore.getState().resources, credits: balance + 50 },
    })
    useGameStore.getState().repayTreasuryLoanEarly()
    const after = useGameStore.getState()
    expect(after.treasuryLoan).toBeNull()
    expect(after.resources.credits).toBe(50)
  })
})