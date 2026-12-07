import { useId, useMemo } from 'react'
import { BUILDING_INFO, ENEMY_FACTIONS, PLANET_SPECIALIZATION_LABELS, PLANET_TYPE_INFO } from '../game/constants'
import { formatAffordabilityHint, getResourceShortfalls, isAffordable } from '../game/affordability'
import { getBuildingCost, getBuildingLevel, getEffectiveMaxPopulation } from '../game/engine'
import { LORE } from '../game/lore'
import { getPlanetEpithet } from '../game/names'
import { getMandateFocus } from '../game/mandateGuide'
import { getSystemSummaryForPlanet } from '../game/galacticMandate'
import {
  CONTENTMENT_HIGH_BONUS_MULT,
  CONTENTMENT_HIGH_THRESHOLD,
  CONTENTMENT_LOW_THRESHOLD,
  CONTENTMENT_RIOTS_PENALTY_MULT,
  CONTENTMENT_RIOTS_THRESHOLD,
  CONTENTMENT_UNREST_PENALTY_MULT,
  formatContentmentFactorBreakdown,
  getContentmentFactors,
  getContentmentLabel,
  resolvePlanetContentment,
} from '../game/contentment'
import {
  OCCUPATION_PRODUCTION_MULT,
  OCCUPATION_UNREST_CYCLES,
  getPacificationProgressPercent,
  getPacificationStabilizeCost,
} from '../game/conquestReprisal'
import {
  BREAD_AND_CIRCUSES_CYCLE_COST,
  DEFAULT_IMPERIAL_EDICT,
} from '../game/edicts'
import {
  DESIGNATION_CHANGE_CREDIT_COST,
  DESIGNATION_RETOOLING_CYCLES,
  DESIGNATION_RETOOLING_OUTPUT_MULT,
  WORLD_DESIGNATION_LABELS,
  WORLD_DESIGNATION_ORDER,
  formatDesignationEffectSummary,
  resolvePlanetDesignation,
  type WorldDesignationId,
} from '../game/worldDesignation'
import {
  GREAT_WORK_DEFINITIONS,
  GREAT_WORK_ORDER,
  formatGreatWorkCost,
  getGreatWorkProgressPercent,
  getGreatWorkStartBlockReason,
  isGreatWorkComplete,
  isGreatWorkInProgress,
  planetCanStartGreatWork,
  type GreatWorkId,
} from '../game/greatWorks'
import {
  DEFENSE_GRID_MAX_LEVEL,
  DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL,
  formatRaidRiskSummary,
  getDefenseGridUpgradeCost,
  isBorderWorld,
  resolvePlanetDefenseGrid,
} from '../game/borderRaids'
import {
  GARRISON_MAX_LEVEL,
  GARRISON_UPKEEP_CREDITS_PER_LEVEL,
  HOMEWORLD_INSURRECTION_CAP,
  INSURRECTION_DANGER_THRESHOLD,
  INSURRECTION_WARNING_THRESHOLD,
  formatInsurrectionDrivers,
  getGarrisonRaiseCost,
  getInsurrectionDelta,
  insurrectionGainMult,
  isHomeworld,
  resolvePlanetGarrison,
  resolvePlanetInsurrection,
} from '../game/insurrection'
import {
  formatReserveSpendWarnings,
  getReserveSpendWarnings,
} from '../game/strategicReserves'
import type { BuildingType, ResourceType } from '../game/types'
import {
  useFoundryInputRatio,
  useGameStore,
  useProductionRates,
  useTechModifiers,
} from '../store/gameStore'
import {
  AffordabilityCostButton,
  AffordabilityHint,
  affordButtonA11y,
} from './AffordabilityCost'
import { EmpireNoosphereStrip } from './EmpireNoosphereStrip'
import { PlanetContentmentBreakdownSection } from './PlanetContentmentBreakdownSection'
import { PlanetProductionBreakdownSection } from './PlanetProductionBreakdownSection'

const RESOURCE_ICONS: Record<ResourceType, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  credits: '⚜️',
  alloys: '🔩',
}

function formatRecipePart(amounts: Partial<Record<ResourceType, number>> | undefined): string {
  return Object.entries(amounts ?? {})
    .map(([resource, amount]) => `${RESOURCE_ICONS[resource as ResourceType]}${amount}`)
    .join(' ')
}

function formatBonus(value: number): string {
  const percent = Math.round(value * 100)
  if (percent === 100) return '100%'
  if (percent > 100) return `+${percent - 100}%`
  return `-${100 - percent}%`
}

export function PlanetPanel() {
  const stabilizeHintId = useId()
  const garrisonHintId = useId()
  const defenseGridHintId = useId()
  const designationSelectId = useId()
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const planets = useGameStore((s) => s.planets)
  const starSystems = useGameStore((s) => s.starSystems)
  const planet = useMemo(
    () => planets.find((p) => p.id === selectedPlanetId),
    [planets, selectedPlanetId]
  )
  const resources = useGameStore((s) => s.resources)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const upgradeBuilding = useGameStore((s) => s.upgradeBuilding)
  const stabilizeOccupation = useGameStore((s) => s.stabilizeOccupation)
  const raiseGarrison = useGameStore((s) => s.raiseGarrison)
  const raiseDefenseGrid = useGameStore((s) => s.raiseDefenseGrid)
  const setPlanetDesignation = useGameStore((s) => s.setPlanetDesignation)
  const startGreatWork = useGameStore((s) => s.startGreatWork)
  const cancelGreatWork = useGameStore((s) => s.cancelGreatWork)
  const rates = useProductionRates()
  const foundryInputRatio = useFoundryInputRatio()
  const mods = useTechModifiers()
  const empireNet = useMemo(
    () => ({
      food: rates.food,
      credits: rates.credits,
    }),
    [rates.food, rates.credits]
  )
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict) ?? DEFAULT_IMPERIAL_EDICT
  const mandateFocus = useGameStore((s) => getMandateFocus(s))
  const systemSummary = useMemo(
    () => getSystemSummaryForPlanet(useGameStore.getState(), planet?.systemId),
    [planets, starSystems, planet?.systemId]
  )

  if (!planet) return null

  const typeInfo = PLANET_TYPE_INFO[planet.type]
  const specInfo = PLANET_SPECIALIZATION_LABELS[typeInfo.specialization]
  const isPlayer = planet.owner === 'player'
  const insurrection = resolvePlanetInsurrection(planet)
  const insurrectionDelta = getInsurrectionDelta(planet, { imperialEdict })

  const faction = planet.enemyFaction
    ? ENEMY_FACTIONS.find((f) => f.id === planet.enemyFaction)
    : undefined
  const epithet = getPlanetEpithet(planet.id)

  return (
    <section className="panel planet-panel" data-tutorial-id="planet-panel">
      <div className="planet-header">
        <span className="planet-icon">{typeInfo.icon}</span>
        <div>
          <h2>{planet.name}</h2>
          {epithet && <p className="planet-epithet">{epithet}</p>}
          <p className="planet-meta">
            {typeInfo.name} ·{' '}
            {planet.owner === 'player' ? LORE.ownership.player : LORE.ownership.enemy}
            {faction && ` · ${faction.shortName}`}
          </p>
          <span
            className="planet-specialization"
            style={{ borderColor: specInfo.color, color: specInfo.color }}
          >
            {specInfo.label}
          </span>
        </div>
      </div>

      {systemSummary.system && (
        <p className="planet-system-context">
          Star system: <strong>{systemSummary.system.name}</strong> ({systemSummary.system.starLabel}) ·{' '}
          {systemSummary.throne} throne · {systemSummary.contested} contested
        </p>
      )}

      {isPlayer && (() => {
        const designation = resolvePlanetDesignation(planet)
        const retooling = planet.designationRetooling ?? 0
        const retoolingActive = retooling > 0
        const selectId = `planet-designation-${designationSelectId}`
        return (
          <div className="planet-designation" data-testid="planet-designation">
            <label className="planet-designation-label" htmlFor={selectId}>
              Industrial designation
            </label>
            <select
              id={selectId}
              className="planet-designation-select"
              value={designation}
              data-testid="planet-designation-select"
              aria-label={`Industrial designation for ${planet.name}`}
              onChange={(event) =>
                setPlanetDesignation(planet.id, event.target.value as WorldDesignationId)
              }
            >
              {WORLD_DESIGNATION_ORDER.map((id) => (
                <option key={id} value={id}>
                  {WORLD_DESIGNATION_LABELS[id]}
                </option>
              ))}
            </select>
            <p className="planet-designation-effect" data-testid="planet-designation-effect">
              {formatDesignationEffectSummary(designation)}
            </p>
            <p className="planet-designation-hint">
              Change costs ⚜️{DESIGNATION_CHANGE_CREDIT_COST} sovereign marks and begins{' '}
              {DESIGNATION_RETOOLING_CYCLES} cycles of
              retooling ({Math.round(DESIGNATION_RETOOLING_OUTPUT_MULT * 100)}% output).
              {retoolingActive &&
                ` Retooling: ${retooling}/${DESIGNATION_RETOOLING_CYCLES} cycles remaining.`}
            </p>
          </div>
        )
      })()}

      {isPlayer && (() => {
        const inProgress = isGreatWorkInProgress(planet)
        const complete = isGreatWorkComplete(planet)
        const canCommission = planetCanStartGreatWork(planet)
        const workId = planet.greatWorkId as GreatWorkId | undefined
        const activeDef = workId ? GREAT_WORK_DEFINITIONS[workId] : undefined

        if (complete && activeDef) {
          return (
            <div className="planet-great-works" data-testid="planet-great-works">
              <h3 className="planet-great-works-title">Great Works</h3>
              <p className="planet-great-works-complete" data-testid="planet-great-work-complete">
                <strong>{activeDef.name}</strong> — dedicated. {activeDef.effectSummary}
              </p>
            </div>
          )
        }

        if (inProgress && activeDef) {
          const remaining = planet.greatWorkCyclesRemaining ?? 0
          const progress = getGreatWorkProgressPercent(planet)
          return (
            <div className="planet-great-works" data-testid="planet-great-works">
              <h3 className="planet-great-works-title">Great Works</h3>
              <p className="planet-great-works-active">
                <strong>{activeDef.name}</strong> under construction
              </p>
              <div className="pacification-bar track" data-testid="planet-great-work-progress">
                <div
                  className="pacification-bar fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="planet-great-works-hint">
                {remaining} cycle{remaining === 1 ? '' : 's'} remaining · {activeDef.effectSummary}
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-compact"
                data-testid="great-work-cancel"
                onClick={() => cancelGreatWork(planet.id)}
              >
                Halt construction (50% refund)
              </button>
            </div>
          )
        }

        return (
          <div className="planet-great-works" data-testid="planet-great-works">
            <h3 className="planet-great-works-title">Great Works</h3>
            <p className="planet-great-works-hint">
              One megaproject per throne world. Full cost paid at groundbreaking; halve returned if
              you halt construction.
            </p>
            <ul className="planet-great-works-list">
              {GREAT_WORK_ORDER.map((id) => {
                const def = GREAT_WORK_DEFINITIONS[id]
                const blockReason = canCommission
                  ? getGreatWorkStartBlockReason(planet, resources, id)
                  : 'This world already hosts or is building a great work.'
                const disabled = blockReason != null
                const reserveHint = disabled
                  ? ''
                  : formatReserveSpendWarnings(
                      getReserveSpendWarnings(resources, def.cost, strategicReserveFloors)
                    )
                const hintId = `great-work-${id}-hint`
                return (
                  <li key={id} className="planet-great-work-option">
                    <div className="planet-great-work-head">
                      <span className="planet-great-work-name">{def.name}</span>
                      <span className="planet-great-work-meta">
                        {formatGreatWorkCost(def)} · {def.cycles} cycles
                      </span>
                    </div>
                    <p className="planet-great-work-effect">{def.effectSummary}</p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-compact"
                      data-testid={`great-work-start-${id}`}
                      disabled={disabled}
                      title={blockReason ?? undefined}
                      aria-label={
                        disabled
                          ? `Break ground: commission ${def.name} on ${planet.name}. ${blockReason}`
                          : `Break ground: commission ${def.name} on ${planet.name}`
                      }
                      onClick={() => startGreatWork(planet.id, id)}
                    >
                      Break ground
                    </button>
                    {disabled && blockReason && (
                      <p className="planet-great-work-block" id={hintId}>
                        {blockReason}
                      </p>
                    )}
                    {reserveHint && (
                      <p
                        className="cost-shortfall planet-great-work-reserve"
                        data-testid={`great-work-reserve-${id}`}
                        role="status"
                      >
                        {reserveHint}
                      </p>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })()}

      {isPlayer && (() => {
        const contentment = resolvePlanetContentment(planet)
        const label = getContentmentLabel(contentment)
        const factors = getContentmentFactors(planet, {
          planets,
          empireNetFood: empireNet.food,
          empireNetCredits: empireNet.credits,
          mods,
          titheRate,
          imperialEdict,
          breadAndCircusesActive:
            imperialEdict !== 'bread-and-circuses' ||
            resources.credits >= BREAD_AND_CIRCUSES_CYCLE_COST,
        })
        const breakdown = formatContentmentFactorBreakdown(factors)
        const outputNote =
          contentment >= CONTENTMENT_HIGH_THRESHOLD
            ? `Output +${Math.round((CONTENTMENT_HIGH_BONUS_MULT - 1) * 100)}%`
            : contentment < CONTENTMENT_RIOTS_THRESHOLD
              ? `Riots — output ${Math.round(CONTENTMENT_RIOTS_PENALTY_MULT * 100)}%`
              : contentment < CONTENTMENT_LOW_THRESHOLD
                ? `Unrest — output ${Math.round(CONTENTMENT_UNREST_PENALTY_MULT * 100)}%`
                : 'Output nominal'
        return (
          <div
            className={`planet-contentment planet-contentment--${label.toLowerCase()}`}
            data-testid="planet-contentment"
            title={breakdown}
          >
            <div className="contentment-header">
              <span>Populace contentment</span>
              <span className="contentment-label">{label}</span>
            </div>
            <div className="pacification-bar track contentment-bar">
              <div
                className="pacification-bar fill contentment-bar-fill"
                style={{ width: `${contentment}%` }}
              />
            </div>
            <p className="contentment-hint">
              {contentment}/100 · {outputNote}. {breakdown}
            </p>
            {insurrection > 0 && (
              <p className="contentment-insurrection" data-testid="contentment-insurrection-factor">
                Insurrection: {insurrection}/100 —{' '}
                {insurrectionDelta > 0
                  ? `+${insurrectionDelta} per cycle while ${label.toLowerCase()} persists`
                  : `cooling ${insurrectionDelta} per cycle`}
              </p>
            )}
          </div>
        )
      })()}

      {isPlayer && (() => {
        const garrison = resolvePlanetGarrison(planet)
        const raiseCost = getGarrisonRaiseCost(garrison)
        const garrisonMaxed = raiseCost === null
        const raiseResourceCost = {
          minerals: 0,
          energy: 0,
          food: 0,
          credits: raiseCost ?? 0,
          alloys: 0,
        }
        const canRaise = !garrisonMaxed && isAffordable(resources, raiseResourceCost)
        const raiseHint = garrisonMaxed
          ? ''
          : formatAffordabilityHint(resources, raiseResourceCost, rates)
        const raiseA11y = affordButtonA11y(raiseHint, garrisonHintId)
        const creditsShort =
          !garrisonMaxed &&
          getResourceShortfalls(resources, raiseResourceCost).some((s) => s.resource === 'credits')
        const gainReductionPct = Math.round(
          (1 - insurrectionGainMult(garrison, imperialEdict)) * 100
        )
        const band =
          insurrection >= INSURRECTION_DANGER_THRESHOLD
            ? 'danger'
            : insurrection >= INSURRECTION_WARNING_THRESHOLD
              ? 'warning'
              : 'calm'
        return (
          <div
            className={`planet-insurrection planet-insurrection--${band}`}
            data-testid="planet-insurrection"
            title={formatInsurrectionDrivers()}
          >
            <div className="insurrection-header">
              <span>Insurrection</span>
              <span className="insurrection-value" data-testid="planet-insurrection-value">
                {insurrection}/100
              </span>
            </div>
            <div
              className="pacification-bar track insurrection-bar"
              role="meter"
              aria-label={`Insurrection on ${planet.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={insurrection}
            >
              <div
                className="pacification-bar fill insurrection-bar-fill"
                style={{ width: `${insurrection}%` }}
              />
            </div>
            <p className="insurrection-hint">
              {isHomeworld(planet)
                ? `The throne world never secedes — pressure holds at ${HOMEWORLD_INSURRECTION_CAP}.`
                : `Riots and unrest fuel revolt; at 100 the world secedes.`}{' '}
              {gainReductionPct > 0 && `Gains reduced ${gainReductionPct}%.`}
            </p>
            <div className="insurrection-garrison" data-testid="planet-garrison">
              <span>
                Garrison {garrison}/{GARRISON_MAX_LEVEL}
              </span>
              <span className="insurrection-upkeep">
                Upkeep ⚜️{garrison * GARRISON_UPKEEP_CREDITS_PER_LEVEL}/cycle
              </span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-compact insurrection-raise"
              data-testid="garrison-raise"
              disabled={!canRaise}
              onClick={() => raiseGarrison(planet.id)}
              {...raiseA11y}
            >
              {garrisonMaxed ? (
                'Garrison at full strength'
              ) : (
                <>
                  Raise garrison (
                  <span className={creditsShort ? 'cost-item cost-item--short' : 'cost-item'}>
                    ⚜️{raiseCost}
                  </span>
                  , +⚜️{GARRISON_UPKEEP_CREDITS_PER_LEVEL}/cycle)
                  <AffordabilityHint hint={raiseHint} id={garrisonHintId} />
                </>
              )}
            </button>
          </div>
        )
      })()}

      {isPlayer && (() => {
        const grid = resolvePlanetDefenseGrid(planet)
        const upgradeCost = getDefenseGridUpgradeCost(grid)
        const gridMaxed = upgradeCost === null
        const gridResourceCost = {
          minerals: upgradeCost?.minerals ?? 0,
          energy: 0,
          food: 0,
          credits: 0,
          alloys: upgradeCost?.alloys ?? 0,
        }
        const canUpgradeGrid = !gridMaxed && isAffordable(resources, gridResourceCost)
        const gridHint = gridMaxed
          ? ''
          : formatAffordabilityHint(resources, gridResourceCost, rates)
        const gridA11y = affordButtonA11y(gridHint, defenseGridHintId)
        const border = isBorderWorld(planet, planets)
        const raidSummary = formatRaidRiskSummary(planet, planets)
        const lastRaid =
          planet.lastRaidTick != null && planet.lastRaidTick > 0
            ? `Last raid: mandate cycle ${planet.lastRaidTick}.`
            : 'No recorded border raids.'
        return (
          <div className="planet-defense-grid" data-testid="planet-defense-grid">
            <h3 className="planet-subsection-title">{LORE.defenseGrid.shortName}</h3>
            <p className="planet-defense-grid-flavor">{LORE.defenseGrid.flavor}</p>
            <p className="planet-defense-grid-tier" data-testid="defense-grid-level">
              Tier {grid}/{DEFENSE_GRID_MAX_LEVEL} · Upkeep ⚜️
              {grid * DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL}/cycle
            </p>
            <p className="planet-defense-grid-hint">{LORE.defenseGrid.tierHint}</p>
            <p
              className={`planet-raid-status${planet.raidIncoming ? ' planet-raid-status--incoming' : ''}`}
              data-testid="planet-raid-status"
            >
              {border ? raidSummary : 'Interior throne holding—hyperlane raids do not apply.'}{' '}
              {border && lastRaid}
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-compact defense-grid-raise"
              data-testid="defense-grid-raise"
              disabled={!canUpgradeGrid}
              onClick={() => raiseDefenseGrid(planet.id)}
              {...gridA11y}
            >
              {gridMaxed ? (
                'Defense grid at full lattice depth'
              ) : (
                <>
                  Raise defense grid (
                  <span className="cost-item">⛏️{upgradeCost.minerals}</span>,{' '}
                  <span className="cost-item">🔩{upgradeCost.alloys}</span>, +⚜️
                  {DEFENSE_GRID_UPKEEP_CREDITS_PER_LEVEL}/tier/cycle)
                  <AffordabilityHint hint={gridHint} id={defenseGridHintId} />
                </>
              )}
            </button>
          </div>
        )
      })()}

      {isPlayer && (planet.occupationUnrest ?? 0) > 0 && (() => {
        const unrest = planet.occupationUnrest ?? 0
        const progress = getPacificationProgressPercent(planet)
        const stabilizeCost = getPacificationStabilizeCost(unrest)
        const stabilizeResourceCost = {
          minerals: 0,
          energy: 0,
          food: 0,
          credits: stabilizeCost,
          alloys: 0,
        }
        const canStabilize = isAffordable(resources, stabilizeResourceCost)
        const stabilizeHint = formatAffordabilityHint(resources, stabilizeResourceCost, rates)
        const stabilizeA11y = affordButtonA11y(stabilizeHint, stabilizeHintId)
        const creditsShort = getResourceShortfalls(resources, stabilizeResourceCost).some(
          (s) => s.resource === 'credits'
        )
        return (
          <div className="planet-pacification" data-tutorial-id="planet-pacification">
            <div className="pacification-header">
              <span>Mandate pacification</span>
              <span className="pacification-cycles">
                {unrest}/{OCCUPATION_UNREST_CYCLES} cycles · output at{' '}
                {Math.round(OCCUPATION_PRODUCTION_MULT * 100)}%
              </span>
            </div>
            <div className="pacification-bar track">
              <div className="pacification-bar fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="pacification-hint">
              Full imperial yield returns when the bar completes. Stabilization edicts skip{' '}
              {Math.min(2, unrest)} cycle{unrest === 1 ? '' : 's'}.
            </p>
            <button
              type="button"
              className="btn btn-ghost btn-compact pacification-stabilize"
              disabled={!canStabilize}
              onClick={() => stabilizeOccupation(planet.id)}
              {...stabilizeA11y}
            >
              Rush stabilizers (
              <span className={creditsShort ? 'cost-item cost-item--short' : 'cost-item'}>
                ⚜️{stabilizeCost}
              </span>
              )
              <AffordabilityHint hint={stabilizeHint} id={stabilizeHintId} />
            </button>
          </div>
        )
      })()}

      <p className="planet-description">{typeInfo.description}</p>

      <div className="planet-traits">
        <div className="trait">
          <span className="trait-label">Survivability</span>
          <div className="trait-bar">
            <div
              className="trait-fill survivability"
              style={{ width: `${typeInfo.survivability * 100}%` }}
            />
          </div>
          <span className="trait-value">{Math.round(typeInfo.survivability * 100)}%</span>
        </div>
        <div className="trait-grid">
          <div className="trait-stat">
            <span>⛏️ {LORE.resourceLabels.minerals}</span>
            <span>{formatBonus(typeInfo.mineralBonus)}</span>
          </div>
          <div className="trait-stat">
            <span>⚡ {LORE.resourceLabels.energy}</span>
            <span>{formatBonus(typeInfo.energyBonus)}</span>
          </div>
          <div className="trait-stat">
            <span>🌾 {LORE.resourceLabels.food}</span>
            <span>{formatBonus(typeInfo.foodBonus)}</span>
          </div>
          <div className="trait-stat">
            <span>⚜️ {LORE.resourceLabels.credits}</span>
            <span>{formatBonus(typeInfo.creditBonus)}</span>
          </div>
        </div>
        {typeInfo.strategicBonus > 0 && (
          <div className="strategic-note">
            🎯 Strategic value: +{typeInfo.strategicBonus} defense · +
            {(typeInfo.strategicBonus / 5).toFixed(1)} credits/cycle from trade routes
          </div>
        )}
      </div>

      <div className="planet-stats">
        <div className="stat">
          <span className="stat-label">Population</span>
          <span className="stat-value">
            {planet.population.toLocaleString()} /{' '}
            {getEffectiveMaxPopulation(planet, mods).toLocaleString()}
          </span>
        </div>
        <div className="stat">
          <span className="stat-label">Aegis Rating</span>
          <span className="stat-value">{planet.defenseRating}</span>
        </div>
        {isPlayer && (
          <div className="stat">
            <span className="stat-label">Net Production</span>
            <span className="stat-value production-rates">
              <span className={rates.minerals >= 0 ? 'positive' : 'negative'}>
                ⛏️{rates.minerals >= 0 ? '+' : ''}
                {rates.minerals.toFixed(1)}
              </span>
              <span className={rates.energy >= 0 ? 'positive' : 'negative'}>
                ⚡{rates.energy >= 0 ? '+' : ''}
                {rates.energy.toFixed(1)}
              </span>
              <span className={rates.food >= 0 ? 'positive' : 'negative'}>
                🌾{rates.food >= 0 ? '+' : ''}
                {rates.food.toFixed(1)}
              </span>
              <span
                className={rates.alloys >= 0 ? 'positive' : 'negative'}
                data-testid="planet-net-alloys"
                aria-label={`${LORE.resourceLabels.alloys} ${rates.alloys >= 0 ? '+' : ''}${rates.alloys.toFixed(1)} per cycle`}
              >
                🔩{rates.alloys >= 0 ? '+' : ''}
                {rates.alloys.toFixed(1)}
              </span>
            </span>
          </div>
        )}
      </div>

      {isPlayer && <EmpireNoosphereStrip />}

      {isPlayer && <PlanetContentmentBreakdownSection planetId={planet.id} />}
      {isPlayer && <PlanetProductionBreakdownSection planetId={planet.id} />}

      {isPlayer && (
        <div className="buildings">
          <h3>{LORE.infrastructureTitle}</h3>
          <div className="building-grid">
            {(Object.keys(BUILDING_INFO) as BuildingType[]).map((type) => {
              const info = BUILDING_INFO[type]
              const level = getBuildingLevel(planet, type)
              const cost = getBuildingCost(type, level, mods)
              const maxed = level >= info.maxLevel

              return (
                <div
                  key={type}
                  className={`building-card${mandateFocus === type ? ' mandate-focus' : ''}`}
                >
                  <div className="building-icon">{info.icon}</div>
                  <div className="building-info">
                    <h4>{info.name}</h4>
                    <p>{info.description}</p>
                    <span className="building-level">
                      Level {level}
                      {maxed ? ' (MAX)' : ` / ${info.maxLevel}`}
                    </span>
                    {info.inputLimited && (
                      <span
                        className="building-recipe"
                        data-testid={`building-recipe-${type}`}
                      >
                        Per tier each cycle: {formatRecipePart(info.consumes)} →{' '}
                        {formatRecipePart(info.produces)}
                        {level > 0 && foundryInputRatio < 1 && (
                          <span
                            className="building-recipe-shortage"
                            data-testid={`building-recipe-shortage-${type}`}
                          >
                            {' '}
                            · Input shortage: running at {Math.round(foundryInputRatio * 100)}%
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                  {!maxed && (
                    <AffordabilityCostButton
                      className="btn btn-upgrade"
                      cost={cost}
                      resources={resources}
                      ratesPerCycle={rates}
                      strategicReserveFloors={strategicReserveFloors}
                      onClick={() => upgradeBuilding(planet.id, type)}
                      label="Upgrade"
                    />
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}
    </section>
  )
}
