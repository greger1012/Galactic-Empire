import { useMemo, useState } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import {
  LOAN_PRINCIPAL_OPTIONS,
  LOAN_TERM_CYCLES,
  computeLoanOffer,
  canTakeTreasuryLoan,
  type TreasuryLoanPrincipal,
} from '../game/treasuryLoans'
import { useGameStore } from '../store/gameStore'

function formatOfferSummary(principal: TreasuryLoanPrincipal): string {
  const offer = computeLoanOffer(principal)
  return `${offer.totalRepayment} total · ${offer.installmentPerCycle}/cycle × ${LOAN_TERM_CYCLES} cycles`
}

export function TreasuryLoansPanel() {
  const treasuryLoan = useGameStore((s) => s.treasuryLoan)
  const lockoutCycles = useGameStore((s) => s.treasuryLoanLockoutCycles ?? 0)
  const credits = useGameStore((s) => s.resources.credits)
  const takeTreasuryLoan = useGameStore((s) => s.takeTreasuryLoan)
  const repayTreasuryLoanEarly = useGameStore((s) => s.repayTreasuryLoanEarly)

  const [confirmPrincipal, setConfirmPrincipal] = useState<TreasuryLoanPrincipal | null>(null)

  const canBorrow = canTakeTreasuryLoan(treasuryLoan, lockoutCycles)

  const activeSummary = useMemo(() => {
    if (!treasuryLoan) return null
    return {
      balance: treasuryLoan.remainingBalance,
      installment: treasuryLoan.installmentPerCycle,
      cyclesLeft: treasuryLoan.cyclesRemaining,
      misses: treasuryLoan.consecutiveMissedPayments,
    }
  }, [treasuryLoan])

  const confirmMessage = useMemo(() => {
    if (confirmPrincipal == null) return ''
    const offer = computeLoanOffer(confirmPrincipal)
    return `Borrow ${confirmPrincipal} sovereign-marks now. You will repay ${offer.totalRepayment} total in installments of ${offer.installmentPerCycle} over ${LOAN_TERM_CYCLES} mandate cycles.`
  }, [confirmPrincipal])

  return (
    <section className="treasury-loans-panel" data-testid="treasury-loans-panel">
      <h3 className="treasury-loans-title">Imperial Treasury</h3>
      <p className="treasury-loans-intro">
        One active loan at a time from the central ledger. Repayments appear as credit consumption in
        the ledger each cycle.
      </p>

      {lockoutCycles > 0 && (
        <p className="treasury-loans-lockout" role="status" data-testid="treasury-loan-lockout">
          New loans locked for {lockoutCycles} cycle{lockoutCycles === 1 ? '' : 's'} after a default.
        </p>
      )}

      {activeSummary ? (
        <dl className="treasury-loans-active" data-testid="treasury-loan-active">
          <div>
            <dt>Remaining balance</dt>
            <dd>{activeSummary.balance}</dd>
          </div>
          <div>
            <dt>Installment / cycle</dt>
            <dd>{activeSummary.installment}</dd>
          </div>
          <div>
            <dt>Cycles remaining</dt>
            <dd>{activeSummary.cyclesLeft}</dd>
          </div>
          <div>
            <dt>Missed payments (streak)</dt>
            <dd>{activeSummary.misses}</dd>
          </div>
        </dl>
      ) : (
        <p className="treasury-loans-idle" data-testid="treasury-loan-none">
          No active treasury loan.
        </p>
      )}

      <div className="treasury-loans-actions">
        {LOAN_PRINCIPAL_OPTIONS.map((principal) => (
          <button
            key={principal}
            type="button"
            className="btn btn-secondary"
            disabled={!canBorrow}
            data-testid={`treasury-loan-offer-${principal}`}
            onClick={() => setConfirmPrincipal(principal)}
          >
            Borrow {principal}
            <span className="treasury-loans-offer-meta">{formatOfferSummary(principal)}</span>
          </button>
        ))}
        {treasuryLoan && (
          <button
            type="button"
            className="btn btn-primary"
            data-testid="treasury-loan-early-repay"
            disabled={credits < treasuryLoan.remainingBalance}
            onClick={() => repayTreasuryLoanEarly()}
          >
            Repay early ({treasuryLoan.remainingBalance})
          </button>
        )}
      </div>

      {confirmPrincipal != null && (
        <ConfirmDialog
          title="Take treasury loan?"
          message={confirmMessage}
          confirmLabel="Borrow"
          onConfirm={() => {
            takeTreasuryLoan(confirmPrincipal)
            setConfirmPrincipal(null)
          }}
          onCancel={() => setConfirmPrincipal(null)}
        />
      )}
    </section>
  )
}