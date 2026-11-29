import { useMemo } from 'react'
import { SHIP_INFO } from '../game/constants'
import { formatAffordabilityHint } from '../game/affordability'
import { getShipCost } from '../game/engine'
import { getFleetCommissionAdvisory } from '../game/fleetAdvisory'
import { getFleetSummary } from '../game/fleetSummary'
import { LORE } from '../game/lore'
import type { ShipType } from '../game/types'
import { getMandateFocus } from '../game/mandateGuide'
import { useGameStore, useProductionRates, useTechModifiers } from '../store/gameStore'
import { AffordabilityCostButton } from './AffordabilityCost'

export function FleetPanel() {
  const fleet = useGameStore((s) => s.fleet)
  const resources = useGameStore((s) => s.resources)
  const productionRates = useProductionRates()
  const planets = useGameStore((s) => s.planets)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const buildShip = useGameStore((s) => s.buildShip)
  const mods = useTechModifiers()
  const fleetSummary = useMemo(() => getFleetSummary(fleet, mods), [fleet, mods])
  const mandateFocus = useGameStore((s) => getMandateFocus(s))
  const advisory = useMemo(
    () =>
      getFleetCommissionAdvisory(useGameStore.getState(), fleet, resources, mods),
    [fleet, resources, planets, selectedPlanetId, mods]
  )

  return (
    <section className={`panel fleet-panel${mandateFocus === 'fleet' ? ' mandate-focus' : ''}`}>
      <h2>{LORE.fleetTitle}</h2>
      <div className="fleet-summary" data-testid="fleet-strength-summary">
        {fleetSummary.isEmpty ? (
          <p className="fleet-summary-empty">No fleets yet</p>
        ) : (
          <>
            <div className="fleet-summary-stats">
              <span>Armadas: {fleetSummary.fleetCount}</span>
              <span>Voidships Commissioned: {fleetSummary.totalShips}</span>
              <span>Armada Strength: {fleetSummary.totalPowerFormatted}</span>
            </div>
            {fleetSummary.breakdownText ? (
              <p className="fleet-summary-breakdown">{fleetSummary.breakdownText}</p>
            ) : null}
          </>
        )}
      </div>

      <div className="fleet-inventory">
        <h3>Active Armada</h3>
        <div className="ship-counts">
          {(Object.keys(fleet) as ShipType[]).map((type) => (
            <div key={type} className="ship-count">
              <span>{SHIP_INFO[type].icon}</span>
              <span>{SHIP_INFO[type].name}</span>
              <span className="count">{fleet[type]}</span>
            </div>
          ))}
        </div>
      </div>

      {advisory.hasTarget && (
        <div className="fleet-advisory" data-tutorial-id="fleet-advisory">
          <p className="fleet-advisory-headline">{advisory.headline}</p>
          {advisory.hints.length > 0 && (
            <ul className="fleet-advisory-hints">
              {advisory.hints.map((hint) => {
                const stockHint = formatAffordabilityHint(resources, hint.cost, productionRates)
                return (
                  <li
                    key={hint.shipType}
                    className={`fleet-advisory-hint${hint.affordable ? '' : ' unaffordable'}${hint.improvesTier ? ' tier-up' : ''}`}
                    title={stockHint || undefined}
                  >
                    <span>
                      {hint.icon} {hint.detail}
                    </span>
                    {!hint.affordable && stockHint && (
                      <span className="fleet-advisory-tag cost-shortfall">{stockHint}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      <div className="shipyard">
        <h3>Void Forge Commission</h3>
        <div className="ship-grid">
          {(Object.keys(SHIP_INFO) as ShipType[]).map((type) => {
            const info = SHIP_INFO[type]
            const cost = getShipCost(type, mods)

            return (
              <div key={type} className="ship-card">
                <span className="ship-icon">{info.icon}</span>
                <div className="ship-info">
                  <h4>{info.name}</h4>
                  <p>{info.description}</p>
                  <span className="ship-power">Armada Value: {info.attackPower}</span>
                </div>
                <AffordabilityCostButton
                  className="btn btn-build"
                  cost={cost}
                  resources={resources}
                  ratesPerCycle={productionRates}
                  onClick={() => buildShip(type)}
                  label="Commission"
                />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
