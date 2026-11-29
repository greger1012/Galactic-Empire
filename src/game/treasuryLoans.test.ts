import { describe, expect, it } from 'vitest'
import { getContentmentFactors } from './contentment'
import { buildEconomyLedger } from './economyLedger'
import { LOAN_REPAYMENT_LEDGER_LABEL } from './treasuryLoans'
import { playerPlanetWithBuildings } from './testFixtures'
import { getTechModifiers } from './research'
import { createInitialState } from './initialState'
import { mergePersistedSave } from './saveFile'
import {
  LOAN_DEFAULT_CONTENTMENT_CYCLES,
  LOAN_LOCKOUT_CYCLES,
  LOAN_MAX_CONSECUTIVE_MISSES,
  LOAN_MISSED_PAYMENT_PENALTY,
  computeLoanOffer,
  createActiveLoan,
  processLoanCyclePayment,
  treasuryDefaultContentmentFactor,
  loanRepaymentLedgerCredits,
} from './treasuryLoans'

describe('treasury loan offers', () => {
  it('computes total repayment with interest and fixed installments', () => {
    const offer = computeLoanOffer(200)
    expect(offer.totalRepayment).toBe(240)
    expect(offer.installmentPerCycle).toBe(12)
    expect(offer.termCycles).toBe(20)
  })
})

describe('loan repayment ledger', () => {
  it('includes loan repayment line when credits can cover installment', () => {
    const offer = computeLoanOffer(200)
    const loan = createActiveLoan(offer)
    const planet = playerPlanetWithBuildings(
      [{ type: 'commandCenter', level: 1 }],
      { id: 'home', name: 'Home' }
    )
    const ledger = buildEconomyLedger(
      [planet],
      getTechModifiers([]),
      'standard',
      'none',
      { minerals: 0, energy: 0, food: 0, credits: 100, alloys: 0 },
      loan
    )
    expect(ledger.empireOverheads).toHaveLength(1)
    expect(ledger.empireOverheads[0].label).toBe(LOAN_REPAYMENT_LEDGER_LABEL)
    expect(ledger.cycle.consumption.credits).toBeGreaterThanOrEqual(12)
  })

  it('omits ledger consumption when installment cannot be paid', () => {
    const loan = createActiveLoan(computeLoanOffer(500))
    expect(loanRepaymentLedgerCredits(loan, 0)).toBe(0)
  })
})

describe('processLoanCyclePayment', () => {
  it('deducts installment and reduces balance', () => {
    const loan = createActiveLoan(computeLoanOffer(200))
    const result = processLoanCyclePayment(loan, 50)
    expect(result.ledgerCreditConsumption).toBe(12)
    expect(result.creditsAfter).toBe(38)
    expect(result.loan?.remainingBalance).toBe(228)
    expect(result.missed).toBe(false)
  })

  it('adds penalty on missed payment', () => {
    const loan = createActiveLoan(computeLoanOffer(200))
    const result = processLoanCyclePayment(loan, 0)
    expect(result.missed).toBe(true)
    expect(result.loan?.remainingBalance).toBe(
      loan.remainingBalance + loan.installmentPerCycle + LOAN_MISSED_PAYMENT_PENALTY
    )
    expect(result.loan?.consecutiveMissedPayments).toBe(1)
  })

  it('defaults after three consecutive misses', () => {
    let loan = createActiveLoan(computeLoanOffer(200))
    for (let i = 0; i < LOAN_MAX_CONSECUTIVE_MISSES - 1; i++) {
      const pass = processLoanCyclePayment(loan, 0)
      expect(pass.defaulted).toBe(false)
      expect(pass.loan).not.toBeNull()
      loan = pass.loan!
    }
    const final = processLoanCyclePayment(loan, 0)
    expect(final.defaulted).toBe(true)
    expect(final.loan).toBeNull()
  })
})

describe('treasury default contentment', () => {
  it('exposes a temporary contentment penalty factor', () => {
    const factor = treasuryDefaultContentmentFactor(LOAN_DEFAULT_CONTENTMENT_CYCLES)
    expect(factor?.label).toBe('Treasury default')
    expect(factor?.delta).toBe(-10)

    const home = createInitialState().planets[0]
    const factors = getContentmentFactors(home, {
      planets: createInitialState().planets,
      empireNetFood: 0,
      empireNetCredits: 0,
      mods: getTechModifiers([]),
      treasuryDefaultContentmentCycles: 5,
    })
    expect(factors.some((f) => f.id === 'treasury-default')).toBe(true)
  })
})

describe('save migration for treasury loans', () => {
  it('defaults missing loan fields when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 3 } as never, createInitialState())
    expect(merged.treasuryLoan).toBeNull()
    expect(merged.treasuryLoanLockoutCycles).toBe(0)
    expect(merged.treasuryDefaultContentmentCycles).toBe(0)
  })

  it('respects lockout cycles from save data', () => {
    const merged = mergePersistedSave(
      { treasuryLoanLockoutCycles: LOAN_LOCKOUT_CYCLES } as never,
      createInitialState()
    )
    expect(merged.treasuryLoanLockoutCycles).toBe(LOAN_LOCKOUT_CYCLES)
  })
})