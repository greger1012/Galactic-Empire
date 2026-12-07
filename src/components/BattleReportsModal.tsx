import { useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { handleDialogTabKey } from '../a11y/dialogFocus'
import { SHIP_INFO } from '../game/constants'
import {
  formatBattleReportOutcome,
  shipClassLosses,
  SHIP_CLASS_ORDER,
  type BattleReport,
} from '../game/battleReports'
import { formatReadableResourceNumber } from '../game/readableResourceNumber'
import { useGameStore } from '../store/gameStore'

export interface BattleReportsModalProps {
  onClose: () => void
  restoreFocusRef?: RefObject<HTMLElement | null>
  initialReportId?: string | null
}

function shipLabel(type: (typeof SHIP_CLASS_ORDER)[number]): string {
  return SHIP_INFO[type].name
}

function LossesTable({
  before,
  after,
  attackerLabel,
  defenderLabel,
  report,
}: {
  before: BattleReport['playerFleetBefore']
  after: BattleReport['playerFleetAfter']
  attackerLabel: string
  defenderLabel: string
  report: BattleReport
}) {
  const playerLosses = shipClassLosses(before, after)
  const hasLegions =
    report.defenderLegionsBefore != null || report.defenderLegionsAfter != null
  const legionBefore = report.defenderLegionsBefore ?? 0
  const legionAfter = report.defenderLegionsAfter ?? 0
  const legionLoss = Math.max(0, legionBefore - legionAfter)

  return (
    <table className="battle-report-losses-table" data-testid="battle-report-losses-table">
      <caption className="imperial-ledger-sr-only">Side by side losses</caption>
      <thead>
        <tr>
          <th scope="col">Class</th>
          <th scope="col">{attackerLabel}</th>
          <th scope="col">{defenderLabel}</th>
        </tr>
        <tr>
          <th scope="col" className="battle-report-subhead">
            Metric
          </th>
          <th scope="col" className="battle-report-subhead">
            Before → after (lost)
          </th>
          <th scope="col" className="battle-report-subhead">
            Before → after (lost)
          </th>
        </tr>
      </thead>
      <tbody>
        {SHIP_CLASS_ORDER.map((type) => (
          <tr key={type}>
            <th scope="row">{shipLabel(type)}</th>
            <td>
              {before[type]} → {after[type]}{' '}
              <span className="battle-report-loss">(−{playerLosses[type]})</span>
            </td>
            <td>
              {report.kind === 'mandateAssault' ? '—' : '—'}
            </td>
          </tr>
        ))}
        {hasLegions && (
          <tr>
            <th scope="row">Hostile legions</th>
            <td>—</td>
            <td>
              {legionBefore} → {legionAfter}{' '}
              <span className="battle-report-loss">(−{legionLoss})</span>
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

function ForecastComparison({ report }: { report: BattleReport }) {
  if (!report.forecast) return null
  const actualLosses = shipClassLosses(report.playerFleetBefore, report.playerFleetAfter)
  const predictedSuccess = Math.round(report.forecast.successChance * 100)
  const actualSuccess =
    report.outcome === 'victory' || report.outcome === 'repelled' ? 'Yes' : 'No'

  return (
    <section className="battle-report-forecast" data-testid="battle-report-forecast">
      <h4>Assault forecast vs outcome</h4>
      <dl className="battle-report-forecast-grid">
        <div>
          <dt>Forecast success</dt>
          <dd>{predictedSuccess}%</dd>
        </div>
        <div>
          <dt>Actual success</dt>
          <dd>{actualSuccess}</dd>
        </div>
      </dl>
      <table className="battle-report-forecast-losses">
        <thead>
          <tr>
            <th scope="col">Class</th>
            <th scope="col">Expected loss</th>
            <th scope="col">Actual loss</th>
          </tr>
        </thead>
        <tbody>
          {SHIP_CLASS_ORDER.map((type) => (
            <tr key={type}>
              <th scope="row">{shipLabel(type)}</th>
              <td>{formatReadableResourceNumber(report.forecast!.expectedLosses[type])}</td>
              <td>{actualLosses[type]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function BattleReportDetail({ report }: { report: BattleReport }) {
  return (
    <article className="battle-report-detail" data-testid="battle-report-detail">
      <header className="battle-report-detail-header">
        <h3>{report.locationName}</h3>
        <p className="battle-report-meta">
          Cycle {report.cycle} · {formatBattleReportOutcome(report)} · {report.attackerLabel} vs{' '}
          {report.defenderLabel}
        </p>
      </header>
      <LossesTable
        before={report.playerFleetBefore}
        after={report.playerFleetAfter}
        attackerLabel={report.attackerLabel}
        defenderLabel={report.defenderLabel}
        report={report}
      />
      {(report.defenseGridLevel != null || report.garrisonLevel != null) && (
        <p className="battle-report-defenses">
          {report.defenseGridLevel != null && (
            <span>Defense grid tier {report.defenseGridLevel}</span>
          )}
          {report.garrisonLevel != null && <span>Garrison level {report.garrisonLevel}</span>}
        </p>
      )}
      {report.orbitalOutcome && (
        <p className="battle-report-orbital">
          Orbital phase: {report.orbitalOutcome}
          {report.orbitalDefenseSuppression != null &&
            ` · Aegis erosion ${Math.round(report.orbitalDefenseSuppression * 100)}%`}
        </p>
      )}
      {report.groundSurvivalPercent != null && (
        <p className="battle-report-ground">
          Ground legion survival: {report.groundSurvivalPercent}%
        </p>
      )}
      <p className="battle-report-veterancy">
        Veterancy: {report.veterancyRankBefore} ({report.veterancyXpBefore} XP) →{' '}
        {report.veterancyRankAfter} ({report.veterancyXpAfter} XP)
      </p>
      {report.fleetBattleDoctrine && (
        <p className="battle-report-doctrine">Fleet doctrine: {report.fleetBattleDoctrine}</p>
      )}
      {report.orbitalDoctrine && (
        <p className="battle-report-doctrine">Orbital doctrine: {report.orbitalDoctrine}</p>
      )}
      {report.lootSummary && <p className="battle-report-loot">{report.lootSummary}</p>}
      {report.conquered && <p className="battle-report-conquest">World brought under Throne law.</p>}
      <ForecastComparison report={report} />
    </article>
  )
}

export function BattleReportsModal({
  onClose,
  restoreFocusRef,
  initialReportId = null,
}: BattleReportsModalProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const battleReports = useGameStore((s) => s.battleReports)
  const [selectedId, setSelectedId] = useState<string | null>(
    initialReportId ?? battleReports[0]?.id ?? null
  )

  const selected = useMemo(
    () => battleReports.find((r) => r.id === selectedId) ?? battleReports[0] ?? null,
    [battleReports, selectedId]
  )

  useEffect(() => {
    if (initialReportId) setSelectedId(initialReportId)
    else if (!selectedId && battleReports[0]) setSelectedId(battleReports[0].id)
  }, [initialReportId, battleReports, selectedId])

  useEffect(() => {
    closeRef.current?.focus()
    return () => {
      restoreFocusRef?.current?.focus()
    }
  }, [restoreFocusRef])

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        onClose()
        return
      }
      const card = cardRef.current
      if (card) handleDialogTabKey(event, card)
      event.stopPropagation()
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [onClose])

  return (
    <div
      className="imperial-ledger-layer battle-reports-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="battle-reports-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={cardRef} className="imperial-ledger-card panel battle-reports-card">
        <header className="imperial-ledger-header battle-reports-header">
          <h2 id={titleId}>Battle reports</h2>
          <p className="imperial-ledger-intro">
            After-action summaries for recent void engagements and border raids (newest first).
          </p>
          <button
            ref={closeRef}
            type="button"
            className="btn btn-ghost battle-reports-close"
            onClick={onClose}
          >
            Close
          </button>
        </header>
        <div className="battle-reports-body">
          {battleReports.length === 0 ? (
            <p className="battle-reports-empty" data-testid="battle-reports-empty">
              No battle reports yet. Mandate assaults and border raids will appear here.
            </p>
          ) : (
            <div className="battle-reports-layout">
              <ul className="battle-reports-list" aria-label="Recent battle reports">
                {battleReports.map((report) => (
                  <li key={report.id}>
                    <button
                      type="button"
                      className={`battle-reports-list-item${
                        selected?.id === report.id ? ' battle-reports-list-item--active' : ''
                      }`}
                      data-testid={`battle-report-list-${report.id}`}
                      aria-current={selected?.id === report.id ? 'true' : undefined}
                      onClick={() => setSelectedId(report.id)}
                    >
                      <span className="battle-reports-list-title">{report.locationName}</span>
                      <span className="battle-reports-list-meta">
                        Cycle {report.cycle} · {formatBattleReportOutcome(report)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              {selected && <BattleReportDetail report={selected} />}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}