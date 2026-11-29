import type { ContentmentFactor } from './contentment'

export const LOAN_PRINCIPAL_OPTIONS = [200, 500, 1000] as const
export type TreasuryLoanPrincipal = (typeof LOAN_PRINCIPAL_OPTIONS)[number]

export const LOAN_TERM_CYCLES = 20
export const LOAN_INTEREST_RATE = 0.2
export const LOAN_MISSED_PAYMENT_PENALTY = 15
export const LOAN_MAX_CONSECUTIVE_MISSES = 3
export const LOAN_DEFAULT_CONTENTMENT_DELTA = -10
export const LOAN_DEFAULT_CONTENTMENT_CYCLES = 10
export const LOAN_LOCKOUT_CYCLES = 30

export const LOAN_REPAYMENT_LEDGER_LABEL = 'Loan repayment'
export const TREASURY_DEFAULT_FACTOR_LABEL = 'Treasury default'

export interface TreasuryLoanOffer {
  principal: TreasuryLoanPrincipal
  totalRepayment: number
  installmentPerCycle: number
  termCycles: number
}

export interface TreasuryActiveLoan {
  principal: TreasuryLoanPrincipal
  totalRepayment: number
  remainingBalance: number
  installmentPerCycle: number
  cyclesRemaining: number
  consecutiveMissedPayments: number
}

export interface TreasuryLoanCycleResult {
  loan: TreasuryActiveLoan | null
  creditsAfter: number
  ledgerCreditConsumption: number
  missed: boolean
  defaulted: boolean
  events: { type: 'info' | 'success' | 'warning' | 'danger'; message: string }[]
}

export function isTreasuryLoanPrincipal(value: unknown): value is TreasuryLoanPrincipal {
  return (
    typeof value === 'number' &&
    (LOAN_PRINCIPAL_OPTIONS as readonly number[]).includes(value)
  )
}

export function computeLoanOffer(principal: TreasuryLoanPrincipal): TreasuryLoanOffer {
  const totalRepayment = Math.ceil(principal * (1 + LOAN_INTEREST_RATE))
  const installmentPerCycle = Math.ceil(totalRepayment / LOAN_TERM_CYCLES)
  return {
    principal,
    totalRepayment,
    installmentPerCycle,
    termCycles: LOAN_TERM_CYCLES,
  }
}

export function createActiveLoan(offer: TreasuryLoanOffer): TreasuryActiveLoan {
  return {
    principal: offer.principal,
    totalRepayment: offer.totalRepayment,
    remainingBalance: offer.totalRepayment,
    installmentPerCycle: offer.installmentPerCycle,
    cyclesRemaining: offer.termCycles,
    consecutiveMissedPayments: 0,
  }
}

export function scheduledLoanInstallment(loan: TreasuryActiveLoan): number {
  return Math.min(loan.installmentPerCycle, loan.remainingBalance)
}

export function loanRepaymentLedgerCredits(
  loan: TreasuryActiveLoan | null | undefined,
  creditsAvailable: number
): number {
  if (!loan) return 0
  const due = scheduledLoanInstallment(loan)
  if (due <= 0) return 0
  return creditsAvailable >= due ? due : 0
}

export function canTakeTreasuryLoan(
  loan: TreasuryActiveLoan | null | undefined,
  lockoutCycles: number | undefined
): boolean {
  return loan == null && (lockoutCycles ?? 0) <= 0
}

export function missedLoanPaymentMessage(due: number, penalty: number): string {
  return `Missed loan payment — ${due} sovereign-marks due, penalty ${penalty} added to the balance.`
}

export function loanDefaultMessage(): string {
  return 'Imperial treasury loan in default — debt written off, worlds lose faith in central finance.'
}

export function loanPaidOffMessage(): string {
  return 'Treasury loan repaid in full. The Imperial ledger is clear.'
}

export function earlyRepayBlockedMessage(balance: number): string {
  return `Early repayment needs ${balance} sovereign-marks on hand.`
}

export function takeLoanSuccessMessage(principal: number): string {
  return `Imperial treasury advance: ${principal} sovereign-marks credited. Repay with interest over ${LOAN_TERM_CYCLES} cycles.`
}

export function earlyRepaySuccessMessage(amount: number): string {
  return `Treasury loan settled early — ${amount} sovereign-marks remitted.`
}

export function processLoanCyclePayment(
  loan: TreasuryActiveLoan,
  creditsAvailable: number
): TreasuryLoanCycleResult {
  const due = scheduledLoanInstallment(loan)
  if (due <= 0) {
    return {
      loan: null,
      creditsAfter: creditsAvailable,
      ledgerCreditConsumption: 0,
      missed: false,
      defaulted: false,
      events: [],
    }
  }

  const nextCyclesRemaining = Math.max(0, loan.cyclesRemaining - 1)

  if (creditsAvailable >= due) {
    const remaining = loan.remainingBalance - due
    const events: TreasuryLoanCycleResult['events'] = []
    if (remaining <= 0) {
      events.push({ type: 'success', message: loanPaidOffMessage() })
      return {
        loan: null,
        creditsAfter: creditsAvailable - due,
        ledgerCreditConsumption: due,
        missed: false,
        defaulted: false,
        events,
      }
    }
    return {
      loan: {
        ...loan,
        remainingBalance: remaining,
        cyclesRemaining: nextCyclesRemaining,
        consecutiveMissedPayments: 0,
      },
      creditsAfter: creditsAvailable - due,
      ledgerCreditConsumption: due,
      missed: false,
      defaulted: false,
      events,
    }
  }

  const consecutive = loan.consecutiveMissedPayments + 1
  const events: TreasuryLoanCycleResult['events'] = [
    {
      type: 'warning',
      message: missedLoanPaymentMessage(due, LOAN_MISSED_PAYMENT_PENALTY),
    },
  ]

  if (consecutive >= LOAN_MAX_CONSECUTIVE_MISSES) {
    events.push({ type: 'danger', message: loanDefaultMessage() })
    return {
      loan: null,
      creditsAfter: creditsAvailable,
      ledgerCreditConsumption: 0,
      missed: true,
      defaulted: true,
      events,
    }
  }

  return {
    loan: {
      ...loan,
      remainingBalance: loan.remainingBalance + due + LOAN_MISSED_PAYMENT_PENALTY,
      consecutiveMissedPayments: consecutive,
      cyclesRemaining: nextCyclesRemaining,
    },
    creditsAfter: creditsAvailable,
    ledgerCreditConsumption: 0,
    missed: true,
    defaulted: false,
    events,
  }
}

export function treasuryDefaultContentmentFactor(
  defaultContentmentCycles: number | undefined
): ContentmentFactor | null {
  const remaining = defaultContentmentCycles ?? 0
  if (remaining <= 0) return null
  return {
    id: 'treasury-default',
    label: TREASURY_DEFAULT_FACTOR_LABEL,
    delta: LOAN_DEFAULT_CONTENTMENT_DELTA,
  }
}

export function normalizeTreasuryLoan(value: unknown): TreasuryActiveLoan | null {
  if (value == null) return null
  if (!isPlainObject(value)) return null
  if (!isTreasuryLoanPrincipal(value.principal)) return null
  if (
    typeof value.totalRepayment !== 'number' ||
    typeof value.remainingBalance !== 'number' ||
    typeof value.installmentPerCycle !== 'number' ||
    typeof value.cyclesRemaining !== 'number' ||
    typeof value.consecutiveMissedPayments !== 'number'
  ) {
    return null
  }
  if (
    !Number.isFinite(value.totalRepayment) ||
    !Number.isFinite(value.remainingBalance) ||
    !Number.isFinite(value.installmentPerCycle) ||
    !Number.isFinite(value.cyclesRemaining) ||
    !Number.isFinite(value.consecutiveMissedPayments)
  ) {
    return null
  }
  return {
    principal: value.principal,
    totalRepayment: value.totalRepayment,
    remainingBalance: Math.max(0, value.remainingBalance),
    installmentPerCycle: value.installmentPerCycle,
    cyclesRemaining: Math.max(0, value.cyclesRemaining),
    consecutiveMissedPayments: Math.max(0, value.consecutiveMissedPayments),
  }
}

export function normalizeLoanLockout(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.floor(value))
}

export function normalizeDefaultContentmentCycles(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return 0
  return Math.max(0, Math.floor(value))
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value)
}