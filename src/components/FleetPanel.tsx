import { useMemo } from 'react'
import { SHIP_INFO } from '../game/constants'
import { getShipCost } from '../game/engine'
import { getFleetCommissionAdvisory } from '../game/fleetAdvisory'
import { LORE } from '../game/lore'
import type { ShipType } from '../game/types'
import { getMandateFocus } from '../game/mandateGuide'
import { useFleetPower, useGameStore, useTechModifiers } from '../store/gameStore'

export function FleetPanel() {
  const fleet = useGameStore((s) => s.fleet)
  const resources = useGameStore((s) => s.resources)
  const planets = useGameStore((s) => s.planets)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const buildShip = useGameStore((s) => s.buildShip)
  const fleetPower = useFleetPower()
  const mods = useTechModifiers()
  const mandateFocus = useGameStore((s) => getMandateFocus(s))
  const advisory = useMemo(
    () =>
      getFleetCommissionAdvisory(useGameStore.getState(), fleet, resources, mods),
    [fleet, resources, planets, selectedPlanetId, mods]
  )

  const totalShips = (Object.values(fleet) as number[]).reduce((a, b) => a + b, 0)

  return (
    <section className={`panel fleet-panel${mandateFocus === 'fleet' ? ' mandate-focus' : ''}`}>
      <h2>{LORE.fleetTitle}</h2>
      <div className="fleet-summary">
        <span>Voidships Commissioned: {totalShips}</span>
        <span>Armada Strength: {fleetPower}</span>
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
              {advisory.hints.map((hint) => (
                <li
                  key={hint.shipType}
                  className={`fleet-advisory-hint${hint.affordable ? '' : ' unaffordable'}${hint.improvesTier ? ' tier-up' : ''}`}
                >
                  <span>
                    {hint.icon} {hint.detail}
                  </span>
                  {!hint.affordable && <span className="fleet-advisory-tag">Insufficient stockpile</span>}
                </li>
              ))}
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
            const affordable =
              resources.minerals >= cost.minerals &&
              resources.energy >= cost.energy &&
              resources.food >= cost.food &&
              resources.credits >= cost.credits

            return (
              <div key={type} className="ship-card">
                <span className="ship-icon">{info.icon}</span>
                <div className="ship-info">
                  <h4>{info.name}</h4>
                  <p>{info.description}</p>
                  <span className="ship-power">Armada Value: {info.attackPower}</span>
                </div>
                <button
                  className="btn btn-build"
                  disabled={!affordable}
                  onClick={() => buildShip(type)}
                >
                  <span className="cost">
                    ⛏️{cost.minerals} ⚡{cost.energy}
                    {cost.credits > 0 && ` ⚜️${cost.credits}`}
                  </span>
                  Commission
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
