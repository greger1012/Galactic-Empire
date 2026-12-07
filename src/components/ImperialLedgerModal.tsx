import { Fragment, useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react'
import { handleDialogTabKey } from '../a11y/dialogFocus'
import { buildEconomyLedger, LEDGER_RESOURCES } from '../game/economyLedger'
import { createEmptyLedgerHistory } from '../game/ledgerHistory'
import { LORE } from '../game/lore'
import { formatReadableResourceDelta, formatReadableResourceNumber } from '../game/readableResourceNumber'
import { getTechModifiers } from '../game/research'
import {
  buildStockpileForecast,
  forecastSnapshotAt,
  STOCKPILE_FORECAST_CYCLES,
} from '../game/stockpileForecast'
import type { ProductionRates, ResourceType } from '../game/types'
import { useGameStore } from '../store/gameStore'
import { ImperialLedgerHistorySection } from './ImperialLedgerHistorySection'
import { ImperialLedgerResourceFlowsSection } from './ImperialLedgerResourceFlowsSection'
import { TreasuryLoansPanel } from './TreasuryLoansPanel'

const RESOURCE_SHORT: Record<ResourceType, string> = {
  minerals: 'Min',
  energy: 'En',
  food: 'Food',
  credits: 'Cr',
  alloys: 'Alloy',
}

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

function formatMult(value: number): string {
  if (value === 1) return '×1'
  return `×${value.toFixed(2).replace(/\.?0+$/, '')}`
}

function NetCell({
  value,
  highlight,
  highlightKind,
}: {
  value: number
  highlight?: boolean
  highlightKind?: 'producer' | 'drain'
}) {
  const classNames = ['imperial-ledger-net-cell']
  if (highlight && highlightKind === 'producer') classNames.push('imperial-ledger-net-cell--top-producer')
  if (highlight && highlightKind === 'drain') classNames.push('imperial-ledger-net-cell--top-drain')
  return (
    <td className={classNames.join(' ')}>
      {formatReadableResourceDelta(value)}
    </td>
  )
}

function MultiplierBreakdown({ multipliers, baseOutput }: { multipliers: ReturnType<typeof buildEconomyLedger>['rows'][0]['multipliers']; baseOutput: ProductionRates }) {
  return (
    <dl className="imperial-ledger-breakdown">
      <div>
        <dt>Occupation</dt>
        <dd>{formatMult(multipliers.occupation)}</dd>
      </div>
      <div>
        <dt>Contentment</dt>
        <dd>{formatMult(multipliers.contentment)}</dd>
      </div>
      <div>
        <dt>Retooling</dt>
        <dd>{formatMult(multipliers.retooling)}</dd>
      </div>
      <div>
        <dt>Combined planet</dt>
        <dd>{formatMult(multipliers.combinedPlanet)}</dd>
      </div>
      {LEDGER_RESOURCES.map((resource) => (
        <div key={resource}>
          <dt>{RESOURCE_SHORT[resource]} designation</dt>
          <dd>
            {formatMult(multipliers.designation[resource])}
            {baseOutput[resource] > 0 ? ` · base ${formatReadableResourceDelta(baseOutput[resource])}` : ''}
          </dd>
        </div>
      ))}
      {LEDGER_RESOURCES.map((resource) => (
        <div key={`gw-${resource}`}>
          <dt>{RESOURCE_SHORT[resource]} Great Work</dt>
          <dd>{formatMult(multipliers.greatWork[resource])}</dd>
        </div>
      ))}
    </dl>
  )
}

export interface ImperialLedgerModalProps {
  onClose: () => void
  restoreFocusRef?: RefObject<HTMLElement | null>
}

export function ImperialLedgerModal({ onClose, restoreFocusRef }: ImperialLedgerModalProps) {
  const titleId = useId()
  const cardRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const planets = useGameStore((s) => s.planets)
  const researched = useGameStore((s) => s.research.researched)
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict)
  const resources = useGameStore((s) => s.resources)
  const treasuryLoan = useGameStore((s) => s.treasuryLoan)
  const warWeariness = useGameStore((s) => s.warWeariness)
  const ledgerHistory = useGameStore((s) => s.ledgerHistory)
  const treasuryDefaultContentmentCycles = useGameStore((s) => s.treasuryDefaultContentmentCycles)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const setStrategicReserveFloor = useGameStore((s) => s.setStrategicReserveFloor)
  const [expandedId, setExpandedId] = useState<string | null>(null)

  const mods = useMemo(() => getTechModifiers(researched), [researched])

  const ledger = useMemo(
    () =>
      buildEconomyLedger(
        planets,
        mods,
        titheRate,
        imperialEdict,
        resources,
        treasuryLoan,
        { warWeariness, treasuryDefaultContentmentCycles }
      ),
    [planets, mods, titheRate, imperialEdict, resources, treasuryLoan, warWeariness, treasuryDefaultContentmentCycles]
  )

  const stockpileForecast = useMemo(
    () =>
      buildStockpileForecast({
        planets,
        stockpile: resources,
        treasuryLoan,
        mods,
        titheRate,
        imperialEdict,
        strategicReserveFloors,
      }),
    [planets, resources, treasuryLoan, mods, titheRate, imperialEdict, strategicReserveFloors]
  )

  useEffect(() => {
    closeRef.current?.focus()
    return () => {
      restoreFocusRef?.current?.focus()
    }
  }, [restoreFocusRef])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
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
      className="imperial-ledger-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="imperial-ledger-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div ref={cardRef} className="imperial-ledger-card panel">
        <header className="imperial-ledger-header">
          <h2 id={titleId}>Imperial Ledger</h2>
          <p className="imperial-ledger-intro">
            Per-cycle resource flow by throne world — net equals imperial production minus consumption.
          </p>
          <dl className="imperial-ledger-empire-mults">
            <div>
              <dt>Tech — minerals</dt>
              <dd>{formatMult(ledger.empireMultipliers.mineralMult)}</dd>
            </div>
            <div>
              <dt>Tech — energy</dt>
              <dd>{formatMult(ledger.empireMultipliers.energyMult)}</dd>
            </div>
            <div>
              <dt>Tech — food</dt>
              <dd>{formatMult(ledger.empireMultipliers.foodMult)}</dd>
            </div>
            <div>
              <dt>Tech — credits</dt>
              <dd>{formatMult(ledger.empireMultipliers.creditMult)}</dd>
            </div>
            <div>
              <dt>Imperial tithe (credits)</dt>
              <dd>{formatMult(ledger.empireMultipliers.titheCreditMult)}</dd>
            </div>
            <div>
              <dt>Edict — minerals</dt>
              <dd>{formatMult(ledger.empireMultipliers.edictMineralMult)}</dd>
            </div>
            <div>
              <dt>Edict — energy</dt>
              <dd>{formatMult(ledger.empireMultipliers.edictEnergyMult)}</dd>
            </div>
            <div>
              <dt>Edict — food</dt>
              <dd>{formatMult(ledger.empireMultipliers.edictFoodMult)}</dd>
            </div>
            <div>
              <dt>Edict — credits</dt>
              <dd>{formatMult(ledger.empireMultipliers.edictCreditMult)}</dd>
            </div>
            <div>
              <dt>Edict — alloys</dt>
              <dd>{formatMult(ledger.empireMultipliers.edictAlloyMult)}</dd>
            </div>
          </dl>
          {ledger.foundryInputRatio < 1 && (
            <p
              className="imperial-ledger-shortage"
              role="status"
              data-testid="imperial-ledger-foundry-shortage"
            >
              Alloy foundries are short of inputs and running at{' '}
              {Math.round(ledger.foundryInputRatio * 100)}% this cycle.
            </p>
          )}
          {ledger.empireOverheads.length > 0 && (
            <ul className="imperial-ledger-overheads" data-testid="imperial-ledger-overheads">
              {ledger.empireOverheads.map((line) => (
                <li key={line.label}>
                  {line.label}: −{line.consumption.credits} sovereign-marks (credits)
                </li>
              ))}
            </ul>
          )}
          <section
            className="imperial-ledger-contentment-drift"
            aria-labelledby="imperial-ledger-contentment-drift-title"
            data-testid="imperial-ledger-contentment-drift"
          >
            <h3 id="imperial-ledger-contentment-drift-title">Empire contentment drift</h3>
            <p className="imperial-ledger-contentment-weariness">
              War weariness {ledger.warWeariness}/100
            </p>
            {ledger.empireContentmentDrift.length > 0 ? (
              <ul className="imperial-ledger-contentment-factors">
                {ledger.empireContentmentDrift.map((factor) => (
                  <li key={factor.id}>
                    {factor.label}: {factor.delta >= 0 ? '+' : ''}
                    {factor.delta}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="imperial-ledger-contentment-quiet">
                No empire-wide drift pressures on the homeworld sample this cycle.
              </p>
            )}
          </section>
        </header>

        <div className="imperial-ledger-body">
        <TreasuryLoansPanel />

        <section
          className="imperial-ledger-reserves"
          aria-labelledby="imperial-ledger-reserves-title"
          data-testid="imperial-ledger-reserves"
        >
          <h3 id="imperial-ledger-reserves-title">Strategic reserves</h3>
          <p className="imperial-ledger-reserves-note">
            Set a floor per stockpile lane (0 turns advisories off). Spending warnings never block
            actions.
          </p>
          <ul className="imperial-ledger-reserves-list">
            {LEDGER_RESOURCES.map((resource) => (
              <li key={resource} className="imperial-ledger-reserves-item">
                <label htmlFor={`imperial-ledger-reserve-${resource}`}>
                  <span aria-hidden="true">{RESOURCE_ICONS[resource]}</span>{' '}
                  {LORE.resourceLabels[resource]}
                </label>
                <input
                  id={`imperial-ledger-reserve-${resource}`}
                  type="number"
                  className="imperial-ledger-reserve-input"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={strategicReserveFloors[resource]}
                  onChange={(event) =>
                    setStrategicReserveFloor(resource, Number(event.target.value))
                  }
                  data-testid={`imperial-ledger-reserve-${resource}`}
                />
              </li>
            ))}
          </ul>
        </section>

        <section
          className="imperial-ledger-forecast"
          aria-labelledby="imperial-ledger-forecast-title"
          data-testid="imperial-ledger-forecast"
        >
          <h3 id="imperial-ledger-forecast-title">Ten-cycle stockpile outlook</h3>
          <p className="imperial-ledger-forecast-note">{stockpileForecast.disclaimer}</p>
          {stockpileForecast.warnings.length > 0 && (
            <ul className="imperial-ledger-forecast-warnings" data-testid="imperial-ledger-forecast-warnings">
              {stockpileForecast.warnings.map((warning) => (
                <li key={warning.resource}>{warning.message}</li>
              ))}
            </ul>
          )}
          <div className="imperial-ledger-forecast-table-wrap">
            <table className="imperial-ledger-forecast-table">
              <thead>
                <tr>
                  <th scope="col">Lane</th>
                  <th scope="col">Now</th>
                  <th scope="col">+5</th>
                  <th scope="col">+10</th>
                  <th scope="col">
                    <span className="imperial-ledger-sr-only">Mandate trend</span>
                    <span aria-hidden="true">Trend</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {LEDGER_RESOURCES.map((resource) => {
                  const now = stockpileForecast.snapshots[0].stockpile[resource]
                  const at5 =
                    forecastSnapshotAt(stockpileForecast, 5)?.stockpile[resource] ?? now
                  const at10 =
                    forecastSnapshotAt(stockpileForecast, STOCKPILE_FORECAST_CYCLES)
                      ?.stockpile[resource] ?? now
                  const runway = stockpileForecast.warnings.find((w) => w.resource === resource)
                  const belowReserveNow =
                    (strategicReserveFloors[resource] ?? 0) > 0 &&
                    now < (strategicReserveFloors[resource] ?? 0)
                  const peak = Math.max(
                    now,
                    at5,
                    at10,
                    ...stockpileForecast.snapshots.map((s) => s.stockpile[resource]),
                    1
                  )
                  return (
                    <tr
                      key={resource}
                      data-testid={`imperial-ledger-forecast-row-${resource}`}
                      className={
                        runway || belowReserveNow
                          ? 'imperial-ledger-forecast-row--warn'
                          : undefined
                      }
                    >
                      <th scope="row">
                        <span aria-hidden="true">{RESOURCE_ICONS[resource]}</span>{' '}
                        {LORE.resourceLabels[resource]}
                      </th>
                      <td>{formatReadableResourceNumber(now)}</td>
                      <td>{formatReadableResourceNumber(at5)}</td>
                      <td>{formatReadableResourceNumber(at10)}</td>
                      <td>
                        <div className="imperial-ledger-forecast-spark" aria-hidden="true">
                          {stockpileForecast.snapshots.map((snap) => {
                            const value = snap.stockpile[resource]
                            const height = Math.max(4, Math.round((value / peak) * 100))
                            return (
                              <span
                                key={snap.cycleOffset}
                                className="imperial-ledger-forecast-bar"
                                style={{ height: `${height}%` }}
                              />
                            )
                          })}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <ImperialLedgerHistorySection history={ledgerHistory ?? createEmptyLedgerHistory()} />

        <ImperialLedgerResourceFlowsSection
          planets={planets}
          researched={researched}
          titheRate={titheRate}
          imperialEdict={imperialEdict}
          stockpile={resources}
          treasuryLoan={treasuryLoan ?? null}
          contentmentOptions={{ warWeariness, treasuryDefaultContentmentCycles }}
        />

        <div className="imperial-ledger-table-wrap">
          <table className="imperial-ledger-table">
            <thead>
              <tr>
                <th scope="col">World</th>
                {LEDGER_RESOURCES.map((resource) => (
                  <th key={resource} scope="col" title={resource}>
                    <span aria-hidden="true">{RESOURCE_ICONS[resource]}</span>
                    <span className="imperial-ledger-th-label">{RESOURCE_SHORT[resource]} net</span>
                  </th>
                ))}
                <th scope="col">
                  <span className="imperial-ledger-sr-only">Multiplier detail</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ledger.rows.map((row) => {
                const expanded = expandedId === row.planetId
                return (
                  <Fragment key={row.planetId}>
                    <tr
                      data-testid={`imperial-ledger-row-${row.planetId}`}
                      data-planet-name={row.planetName}
                    >
                      <th scope="row">
                        <span className="imperial-ledger-world-name">{row.planetName}</span>
                        <span className="imperial-ledger-world-meta">
                          {row.designationLabel} · {row.contentmentLabel}
                        </span>
                      </th>
                      {LEDGER_RESOURCES.map((resource) => {
                        const isProducer = ledger.highlights.topProducerId[resource] === row.planetId
                        const isDrain = ledger.highlights.topDrainId[resource] === row.planetId
                        return (
                          <NetCell
                            key={resource}
                            value={row.net[resource]}
                            highlight={isProducer || isDrain}
                            highlightKind={isProducer ? 'producer' : isDrain ? 'drain' : undefined}
                          />
                        )
                      })}
                      <td>
                        <button
                          type="button"
                          className="btn btn-ghost imperial-ledger-expand"
                          aria-expanded={expanded}
                          onClick={() => setExpandedId(expanded ? null : row.planetId)}
                        >
                          {expanded ? 'Hide multipliers' : 'Multipliers'}
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr className="imperial-ledger-detail-row">
                        <td colSpan={LEDGER_RESOURCES.length + 2}>
                          <MultiplierBreakdown
                            multipliers={row.multipliers}
                            baseOutput={row.baseOutput}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                )
              })}
            </tbody>
            <tfoot>
              <tr data-testid="imperial-ledger-totals-row">
                <th scope="row">Empire total</th>
                {LEDGER_RESOURCES.map((resource) => (
                  <NetCell key={resource} value={ledger.totals.net[resource]} />
                ))}
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
        </div>

        <footer className="imperial-ledger-footer">
          <p className="imperial-ledger-legend">
            Highlighted cells: largest producer (mint) and largest consumer (ember) per resource lane.
          </p>
          <button ref={closeRef} type="button" className="btn btn-secondary" onClick={onClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
  )
}
