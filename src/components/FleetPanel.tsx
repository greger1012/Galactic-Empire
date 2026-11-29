import { useMemo } from 'react'
import { SHIP_INFO } from '../game/constants'
import { formatAffordabilityHint } from '../game/affordability'
import { formatShipyardRequirementHint, getShipCost } from '../game/engine'
import {
  ALLOY_PLATING_NAME,
  ALLOY_PLATING_SUMMARY,
  getAlloyPlatingCost,
} from '../game/alloyPlating'
import { getFleetCommissionAdvisory } from '../game/fleetAdvisory'
import {
  FLEET_BATTLE_DOCTRINE_ORDER,
  FLEET_BATTLE_DOCTRINES,
  formatFleetBattleDoctrineEffect,
  type FleetBattleDoctrine,
} from '../game/doctrine'
import {
  formatFleetVeterancyEffect,
  formatFleetVeterancyProgress,
  getFleetVeterancyRankInfo,
} from '../game/veterancy'
import { getFleetSummary } from '../game/fleetSummary'
import { LORE } from '../game/lore'
import type { ShipType } from '../game/types'
import { getMandateFocus } from '../game/mandateGuide'
import { useFleetPower, useGameStore, useProductionRates, useTechModifiers } from '../store/gameStore'
import { AffordabilityCostButton } from './AffordabilityCost'

export function FleetPanel() {
  const fleet = useGameStore((s) => s.fleet)
  const fleetBattleDoctrine = useGameStore((s) => s.fleetBattleDoctrine)
  const fleetBattleXp = useGameStore((s) => s.fleetBattleXp)
  const setFleetBattleDoctrine = useGameStore((s) => s.setFleetBattleDoctrine)
  const fleetAlloyPlating = useGameStore((s) => s.fleetAlloyPlating)
  const refitAlloyPlating = useGameStore((s) => s.refitAlloyPlating)
  const alloyPlatingCost = useMemo(() => getAlloyPlatingCost(), [])
  const resources = useGameStore((s) => s.resources)
  const productionRates = useProductionRates()
  const planets = useGameStore((s) => s.planets)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const buildShip = useGameStore((s) => s.buildShip)
  const fleetPower = useFleetPower()
  const mods = useTechModifiers()
  const fleetSummary = useMemo(() => getFleetSummary(fleet, mods), [fleet, mods])
  const mandateFocus = useGameStore((s) => getMandateFocus(s))
  const veterancyRank = useMemo(() => getFleetVeterancyRankInfo(fleetBattleXp), [fleetBattleXp])
  const advisory = useMemo(
    () =>
      getFleetCommissionAdvisory(useGameStore.getState(), fleet, resources, mods),
    [fleet, resources, planets, selectedPlanetId, mods]
  )

  return (
    <section className={`panel fleet-panel${mandateFocus === 'fleet' ? ' mandate-focus' : ''}`}>
      <h2>{LORE.fleetTitle}</h2>
      <div className="fleet-summary" data-testid="fleet-strength-summary">
        <div className="fleet-summary-stats">
          <span>Voidships Commissioned: {fleetSummary.totalShips}</span>
          <span>Armada Strength: {fleetPower}</span>
        </div>
        {fleetSummary.isEmpty ? (
          <p className="fleet-summary-empty">No fleets yet</p>
        ) : fleetSummary.breakdownText ? (
          <p className="fleet-summary-breakdown">{fleetSummary.breakdownText}</p>
        ) : null}
      </div>

      <div className="fleet-veterancy-control" data-testid="fleet-veterancy-control">
        <span className="fleet-veterancy-control-label" id="fleet-veterancy-label">
          Fleet veterancy
        </span>
        <span className="fleet-veterancy-control-rank" data-testid="fleet-veterancy-rank">
          {veterancyRank.name}
        </span>
        <span className="fleet-veterancy-control-progress" data-testid="fleet-veterancy-progress">
          {formatFleetVeterancyProgress(fleetBattleXp)}
        </span>
        <span
          className="fleet-veterancy-control-effect"
          data-testid="fleet-veterancy-effect"
          aria-labelledby="fleet-veterancy-label"
        >
          {formatFleetVeterancyEffect(fleetBattleXp)}
        </span>
      </div>

      <div className="fleet-doctrine-control" data-testid="fleet-battle-doctrine-control">
        <label className="fleet-doctrine-control-label" htmlFor="fleet-battle-doctrine">
          Battle doctrine
        </label>
        <select
          id="fleet-battle-doctrine"
          className="fleet-doctrine-control-select"
          data-testid="fleet-battle-doctrine-select"
          aria-label="Fleet battle doctrine before the next engagement"
          value={fleetBattleDoctrine}
          onChange={(event) =>
            setFleetBattleDoctrine(event.target.value as FleetBattleDoctrine)
          }
        >
          {FLEET_BATTLE_DOCTRINE_ORDER.map((id) => {
            const info = FLEET_BATTLE_DOCTRINES.find((entry) => entry.id === id)
            if (!info) return null
            return (
              <option key={id} value={id}>
                {info.name}
              </option>
            )
          })}
        </select>
        <span className="fleet-doctrine-control-effect" data-testid="fleet-battle-doctrine-effect">
          {formatFleetBattleDoctrineEffect(fleetBattleDoctrine)}
        </span>
      </div>

      <div
        className="fleet-plating-control"
        data-testid="fleet-alloy-plating"
        role="group"
        aria-labelledby="fleet-alloy-plating-label"
      >
        <span className="fleet-plating-control-label" id="fleet-alloy-plating-label">
          {ALLOY_PLATING_NAME}
        </span>
        {fleetAlloyPlating ? (
          <span className="fleet-plating-control-status" data-testid="fleet-alloy-plating-status">
            Fitted
          </span>
        ) : (
          <AffordabilityCostButton
            className="btn btn-secondary btn-compact"
            cost={alloyPlatingCost}
            resources={resources}
            ratesPerCycle={productionRates}
            onClick={refitAlloyPlating}
            label="Refit armada"
          />
        )}
        <span className="fleet-plating-control-effect" data-testid="fleet-alloy-plating-effect">
          {ALLOY_PLATING_SUMMARY}
          {fleetAlloyPlating ? '' : ' One-time refit; covers future hulls too.'}
        </span>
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
            const shipyardHint = formatShipyardRequirementHint(type, planets)

            return (
              <div key={type} className="ship-card" data-ship-type={type}>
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
                  blockHint={shipyardHint || undefined}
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
