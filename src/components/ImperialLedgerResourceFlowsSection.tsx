import { useMemo } from 'react'
import { LEDGER_RESOURCES, type EconomyLedgerContentmentOptions } from '../game/economyLedger'
import { buildEmpireResourceFlows } from '../game/empireResourceFlows'
import { LORE } from '../game/lore'
import { formatReadableResourceDelta, formatReadableResourceNumber } from '../game/readableResourceNumber'
import type { ResourceType } from '../game/types'
import type { ImperialEdict } from '../game/edicts'
import { getTechModifiers } from '../game/research'
import type { TitheRate } from '../game/tithe'
import type { TreasuryActiveLoan } from '../game/treasuryLoans'
import type { Planet, Resources } from '../game/types'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

function formatShare(share: number): string {
  if (share <= 0 || !Number.isFinite(share)) return '0%'
  return `${Math.round(share * 100)}%`
}

export interface ImperialLedgerResourceFlowsSectionProps {
  planets: Planet[]
  researched: string[]
  titheRate: TitheRate
  imperialEdict: ImperialEdict
  stockpile: Resources
  treasuryLoan: TreasuryActiveLoan | null
  contentmentOptions: EconomyLedgerContentmentOptions
}

export function ImperialLedgerResourceFlowsSection({
  planets,
  researched,
  titheRate,
  imperialEdict,
  stockpile,
  treasuryLoan,
  contentmentOptions,
}: ImperialLedgerResourceFlowsSectionProps) {
  const mods = useMemo(() => getTechModifiers(researched), [researched])

  const flows = useMemo(
    () =>
      buildEmpireResourceFlows({
        planets,
        mods,
        titheRate,
        imperialEdict,
        stockpile,
        treasuryLoan,
        contentmentOptions,
      }),
    [planets, mods, titheRate, imperialEdict, stockpile, treasuryLoan, contentmentOptions]
  )

  return (
    <section
      className="imperial-ledger-resource-flows"
      aria-labelledby="imperial-ledger-resource-flows-title"
      data-testid="imperial-ledger-resource-flows"
    >
      <h3 id="imperial-ledger-resource-flows-title">Resource flows</h3>
      <p className="imperial-ledger-resource-flows-note">
        Per-cycle inflows and outflows by source and sink. Net matches the resource bar for this
        mandate cycle.
      </p>

      <div className="imperial-ledger-resource-flows-list">
        {LEDGER_RESOURCES.map((resource) => {
          const snapshot = flows.byResource[resource]
          const deficit = snapshot.inDeficit
          const panelId = `imperial-ledger-resource-flows-panel-${resource}`
          return (
            <article
              key={resource}
              className={
                deficit
                  ? 'imperial-ledger-resource-flows-card imperial-ledger-resource-flows-card--deficit'
                  : 'imperial-ledger-resource-flows-card'
              }
              data-testid={`imperial-ledger-resource-flows-${resource}`}
              aria-labelledby={`imperial-ledger-resource-flows-heading-${resource}`}
            >
              <header className="imperial-ledger-resource-flows-card-header">
                <h4 id={`imperial-ledger-resource-flows-heading-${resource}`}>
                  <span aria-hidden="true">{RESOURCE_ICONS[resource]}</span>{' '}
                  {LORE.resourceLabels[resource]}
                </h4>
                <p className="imperial-ledger-resource-flows-net">
                  Net{' '}
                  <strong>{formatReadableResourceDelta(snapshot.net)}</strong> per cycle
                </p>
                {deficit && snapshot.biggestSink && (
                  <p
                    className="imperial-ledger-resource-flows-deficit"
                    role="status"
                    data-testid={`imperial-ledger-resource-flows-deficit-${resource}`}
                  >
                    Running a deficit — largest sink: {snapshot.biggestSink.label} (
                    {formatReadableResourceNumber(snapshot.biggestSink.amount)}/cycle,{' '}
                    {formatShare(snapshot.biggestSink.share)} of outflows).
                  </p>
                )}
              </header>

              <div className="imperial-ledger-resource-flows-columns" id={panelId}>
                <div>
                  <h5>Inflows</h5>
                  {snapshot.inflows.length === 0 ? (
                    <p className="imperial-ledger-resource-flows-quiet">No inflows this cycle.</p>
                  ) : (
                    <table className="imperial-ledger-resource-flows-table">
                      <caption className="imperial-ledger-sr-only">
                        {LORE.resourceLabels[resource]} inflows
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Source</th>
                          <th scope="col">Per cycle</th>
                          <th scope="col">Share</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snapshot.inflows.map((row) => (
                          <tr key={row.id}>
                            <th scope="row">{row.label}</th>
                            <td>{formatReadableResourceDelta(row.amount)}</td>
                            <td>{formatShare(row.share)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th scope="row">Total inflow</th>
                          <td>{formatReadableResourceDelta(snapshot.totalInflow)}</td>
                          <td>100%</td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>

                <div>
                  <h5>Outflows</h5>
                  {snapshot.outflows.length === 0 ? (
                    <p className="imperial-ledger-resource-flows-quiet">No outflows this cycle.</p>
                  ) : (
                    <table className="imperial-ledger-resource-flows-table">
                      <caption className="imperial-ledger-sr-only">
                        {LORE.resourceLabels[resource]} outflows
                      </caption>
                      <thead>
                        <tr>
                          <th scope="col">Sink</th>
                          <th scope="col">Per cycle</th>
                          <th scope="col">Share</th>
                        </tr>
                      </thead>
                      <tbody>
                        {snapshot.outflows.map((row) => (
                          <tr key={row.id}>
                            <th scope="row">{row.label}</th>
                            <td>−{formatReadableResourceNumber(row.amount)}</td>
                            <td>{formatShare(row.share)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr>
                          <th scope="row">Total outflow</th>
                          <td>−{formatReadableResourceNumber(snapshot.totalOutflow)}</td>
                          <td>100%</td>
                        </tr>
                      </tfoot>
                    </table>
                  )}
                </div>
              </div>

              {snapshot.topWorlds.length > 0 && (
                <div className="imperial-ledger-resource-flows-worlds">
                  <h5>Top throne worlds</h5>
                  <ol className="imperial-ledger-resource-flows-world-list">
                    {snapshot.topWorlds.map((world) => (
                      <li key={world.planetId}>
                        <span className="imperial-ledger-resource-flows-world-name">
                          {world.planetName}
                        </span>
                        : {formatReadableResourceDelta(world.amount)}/cycle ({formatShare(world.share)}{' '}
                        of inflow)
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}