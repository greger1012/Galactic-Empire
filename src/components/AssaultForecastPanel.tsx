import { useEffect, useMemo } from 'react'
import { SHIP_INFO } from '../game/constants'
import { ASSAULT_FORECAST_UI_SAMPLES, buildAssaultForecast } from '../game/assaultForecast'
import { fleetToShipCounts } from '../game/battleReports'
import { useFleetPower, useGameStore, useTechModifiers } from '../store/gameStore'
import type { ShipType } from '../game/types'

export function AssaultForecastPanel({ planetId }: { planetId: string }) {
  const planets = useGameStore((s) => s.planets)
  const fleet = useGameStore((s) => s.fleet)
  const warWeariness = useGameStore((s) => s.warWeariness)
  const fleetBattleDoctrine = useGameStore((s) => s.fleetBattleDoctrine)
  const fleetBattleXp = useGameStore((s) => s.fleetBattleXp)
  const fleetAlloyPlating = useGameStore((s) => s.fleetAlloyPlating)
  const mods = useTechModifiers()
  const fleetPower = useFleetPower()

  const forecast = useMemo(() => {
    const target = planets.find((p) => p.id === planetId)
    if (!target || target.owner !== 'enemy') return null
    return buildAssaultForecast({
      target,
      planets,
      fleet,
      mods,
      warWeariness,
      fleetBattleDoctrine,
      fleetBattleXp,
      fleetAlloyPlating,
      samples: ASSAULT_FORECAST_UI_SAMPLES,
    })
  }, [
    planetId,
    planets,
    fleet,
    mods,
    warWeariness,
    fleetBattleDoctrine,
    fleetBattleXp,
    fleetAlloyPlating,
    fleetPower,
  ])

  const setCachedAssaultForecast = useGameStore((s) => s.setCachedAssaultForecast)

  useEffect(() => {
    if (!forecast) return
    setCachedAssaultForecast(planetId, {
      successChance: forecast.successChance,
      expectedLosses: fleetToShipCounts(forecast.expectedLosses),
    })
  }, [forecast, planetId, setCachedAssaultForecast])

  if (!forecast) return null

  const successPercent = Math.round(forecast.successChance * 100)
  const lossLines = (Object.keys(forecast.expectedLosses) as ShipType[])
    .filter((type) => forecast.expectedLosses[type] > 0)
    .map((type) => {
      const value = forecast.expectedLosses[type]
      const label = SHIP_INFO[type].name
      const icon = SHIP_INFO[type].icon
      return (
        <li key={type}>
          {icon} {label}: ~{Number.isInteger(value) ? value : value.toFixed(1)}
        </li>
      )
    })

  return (
    <div
      className="assault-forecast"
      data-testid="assault-forecast"
      aria-labelledby={`assault-forecast-${planetId}`}
    >
      <h4 id={`assault-forecast-${planetId}`}>Assault forecast</h4>
      <p className="assault-forecast-odds">
        <strong>{successPercent}%</strong> estimated mandate success
      </p>
      {lossLines.length > 0 ? (
        <div className="assault-forecast-losses">
          <span>Expected void hull losses</span>
          <ul>{lossLines}</ul>
        </div>
      ) : (
        <p className="assault-forecast-muted">Minimal projected void attrition.</p>
      )}
      <p className="assault-forecast-weariness">
        War weariness: <strong>+{forecast.launchWeariness}</strong> on launch
        {forecast.failureWearinessExtra > 0 && (
          <>
            {' '}
            · <strong>+{forecast.failureWearinessExtra}</strong> more if the mandate breaks (plus
            hull-loss strain)
          </>
        )}
      </p>
      <p className="assault-forecast-note">{forecast.disclaimer}</p>
    </div>
  )
}