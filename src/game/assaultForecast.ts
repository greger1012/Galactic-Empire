import { getSurvivalRatio, issueMoveOrder, updateBattle } from '../battle/battleLogic'
import {
  getOrbitalFleetLosses,
  type OrbitalDoctrine,
} from '../battle/orbitalEngagement'
import {
  issueVoidMoveOrder,
  updateOrbitalTactical,
} from '../battle/orbitalTactical/logic'
import { resolveOrbitalFromTactical } from '../battle/orbitalTactical/resolveFromTactical'
import { createOrbitalTacticalBattle } from '../battle/orbitalTactical/spawn'
import { createBattle, type BattleSetup } from '../battle/spawnBattle'
import { ENEMY_FACTIONS } from './constants'
import {
  getEffectiveAegis,
  suggestOrbitalDoctrine,
} from './conquestAssessment'
import { getFleetPower } from './engine'
import type { FleetBattleDoctrine } from './doctrine'
import type { Fleet, Planet, ShipType } from './types'
import type { TechModifiers } from './research'
import { SeededRng, runWithSeededRandom } from './seededRandom'
import {
  WAR_WEARINESS_ASSAULT_LAUNCH_GAIN,
  WAR_WEARINESS_FAILED_ASSAULT_GAIN,
  countFleetHullLoss,
  hullLossWearinessGain,
} from './warWeariness'

export const ASSAULT_FORECAST_SAMPLES = 500
/** Lighter sample count for interactive UI — full budget remains the default API. */
export const ASSAULT_FORECAST_UI_SAMPLES = 96
export const ASSAULT_FORECAST_DISCLAIMER =
  'Monte Carlo estimate from automated void and ground engagements (suggested doctrine, steady autopilot). Your tactics will shift the outcome.'

const BATTLE_DT = 0.35
const ORBITAL_MAX_ELAPSED = 72
const GROUND_MAX_ELAPSED = 140

export interface AssaultForecastInput {
  target: Planet
  planets: Planet[]
  fleet: Fleet
  mods: TechModifiers
  warWeariness?: number
  fleetBattleDoctrine: FleetBattleDoctrine
  fleetBattleXp: number
  fleetAlloyPlating: boolean
  doctrine?: OrbitalDoctrine
  samples?: number
  seed?: number
}

export interface AssaultForecast {
  successChance: number
  expectedLosses: Fleet
  launchWeariness: number
  failureWearinessExtra: number
  expectedWearinessOnLaunch: number
  expectedWearinessIfFails: number
  samples: number
  deterministic: boolean
  disclaimer: string
}

export interface AssaultTrialResult {
  success: boolean
  abortedInOrbit: boolean
  endFleet: Fleet
  totalWearinessGain: number
  failureWearinessGain: number
}

function emptyFleet(): Fleet {
  return { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }
}

function cloneFleet(fleet: Fleet): Fleet {
  return { ...fleet }
}

function applyFleetCasualties(fleet: Fleet, casualtyRate: number): Fleet {
  const result = cloneFleet(fleet)
  for (const type of Object.keys(result) as ShipType[]) {
    const loss = Math.floor(result[type] * casualtyRate)
    result[type] = Math.max(0, result[type] - loss)
  }
  return result
}

function applyFleetCasualtiesFromPartial(fleet: Fleet, losses: Partial<Fleet>): Fleet {
  const result = cloneFleet(fleet)
  for (const type of Object.keys(losses) as ShipType[]) {
    result[type] = Math.max(0, result[type] - (losses[type] ?? 0))
  }
  return result
}

function getTotalShips(fleet: Fleet): number {
  return Object.values(fleet).reduce((sum, n) => sum + n, 0)
}

function autoPlayOrbital(
  state: ReturnType<typeof createOrbitalTacticalBattle>
): ReturnType<typeof createOrbitalTacticalBattle> {
  const playerIds = state.ships.filter((s) => s.team === 'player' && s.health > 0).map((s) => s.id)
  let next = { ...state, selectedUnitIds: playerIds }
  next = issueVoidMoveOrder(next, next.aegisX - 60, next.aegisY)

  while (next.status === 'active' && next.elapsed < ORBITAL_MAX_ELAPSED) {
    next = updateOrbitalTactical(next, BATTLE_DT)
  }
  return next
}

function autoPlayGround(state: ReturnType<typeof createBattle>): ReturnType<typeof createBattle> {
  const playerIds = state.units
    .filter((u) => u.team === 'player' && u.state !== 'dead' && u.state !== 'dying')
    .map((u) => u.id)
  let next = { ...state, selectedUnitIds: playerIds }
  next = issueMoveOrder(next, state.width - 130, state.height / 2)

  while (next.status === 'active' && next.elapsed < GROUND_MAX_ELAPSED) {
    next = updateBattle(next, BATTLE_DT)
  }
  return next
}

function buildBattleSetup(
  input: AssaultForecastInput,
  effectiveAegis: number,
  fleetPower: number
): BattleSetup {
  const faction = input.target.enemyFaction
    ? ENEMY_FACTIONS.find((f) => f.id === input.target.enemyFaction)
    : undefined
  return {
    planetId: input.target.id,
    planetName: input.target.name,
    planetType: input.target.type,
    enemyFactionId: input.target.enemyFaction,
    enemyColor: faction?.color ?? '#ff6b6b',
    fleetPower,
    defenseRating: effectiveAegis,
    mods: input.mods,
    frontierWave: input.target.frontierWave ?? 0,
    isFrontierBoss: input.target.isFrontierBoss ?? false,
  }
}

export function simulateAssaultTrial(
  input: AssaultForecastInput,
  rng: SeededRng
): AssaultTrialResult {
  return runWithSeededRandom(rng, () => {
    const startFleet = cloneFleet(input.fleet)
    let fleet = startFleet
    let totalWearinessGain = WAR_WEARINESS_ASSAULT_LAUNCH_GAIN
    let failureWearinessGain = 0

    const effectiveAegis = getEffectiveAegis(input.target, input.planets)
    const doctrine =
      input.doctrine ??
      suggestOrbitalDoctrine(input.fleet, effectiveAegis, input.mods).doctrine
    const setup = buildBattleSetup(input, effectiveAegis, getFleetPower(fleet, input.mods))

    let orbital = createOrbitalTacticalBattle(
      setup.planetName,
      effectiveAegis,
      fleet,
      doctrine,
      input.mods,
      setup.enemyColor,
      input.fleetBattleDoctrine,
      input.fleetBattleXp,
      input.fleetAlloyPlating
    )
    orbital = autoPlayOrbital(orbital)

    const orbitalResult = resolveOrbitalFromTactical(
      orbital,
      effectiveAegis,
      fleet,
      input.mods
    )
    const orbitalLosses = getOrbitalFleetLosses(fleet, orbitalResult.fleetLossRate)
    const fleetAfterOrbital = applyFleetCasualtiesFromPartial(fleet, orbitalLosses)
    const orbitalHullWeariness = hullLossWearinessGain(
      countFleetHullLoss(fleet, fleetAfterOrbital)
    )
    totalWearinessGain += orbitalHullWeariness
    fleet = fleetAfterOrbital

    if (getTotalShips(fleet) === 0) {
      return {
        success: false,
        abortedInOrbit: true,
        endFleet: fleet,
        totalWearinessGain,
        failureWearinessGain: WAR_WEARINESS_FAILED_ASSAULT_GAIN + orbitalHullWeariness,
      }
    }

    const groundDefense = Math.max(
      8,
      Math.floor(effectiveAegis * (1 - orbitalResult.defenseSuppression))
    )
    let ground = createBattle({
      ...setup,
      fleetPower: getFleetPower(fleet, input.mods),
      defenseRating: groundDefense,
      deploymentMult: orbitalResult.deploymentMult,
      legionDamageMult: orbitalResult.legionDamageMult,
      orbitalChronicle: orbitalResult.chronicle,
      fleetBattleDoctrine: input.fleetBattleDoctrine,
      fleetBattleXp: input.fleetBattleXp,
      fleetAlloyPlating: input.fleetAlloyPlating,
    })
    ground = autoPlayGround(ground)

    const fleetBeforeGround = fleet
    if (ground.status === 'victory') {
      const survivalRatio = getSurvivalRatio(ground)
      const casualtyRate = Math.min(0.7, Math.max(0.1, 1 - survivalRatio * 0.85))
      fleet = applyFleetCasualties(fleet, casualtyRate)
      const groundHullWeariness = hullLossWearinessGain(
        countFleetHullLoss(fleetBeforeGround, fleet)
      )
      totalWearinessGain += groundHullWeariness
      return {
        success: true,
        abortedInOrbit: false,
        endFleet: fleet,
        totalWearinessGain,
        failureWearinessGain: 0,
      }
    }

    fleet = applyFleetCasualties(fleet, 0.75)
    const failHullWeariness = hullLossWearinessGain(countFleetHullLoss(fleetBeforeGround, fleet))
    failureWearinessGain =
      WAR_WEARINESS_FAILED_ASSAULT_GAIN + failHullWeariness
    totalWearinessGain += failureWearinessGain

    return {
      success: false,
      abortedInOrbit: false,
      endFleet: fleet,
      totalWearinessGain,
      failureWearinessGain,
    }
  })
}

export function buildAssaultForecast(input: AssaultForecastInput): AssaultForecast {
  const samples = input.samples ?? ASSAULT_FORECAST_SAMPLES
  const rootSeed = input.seed ?? 0x8a55a117
  const baseRng = new SeededRng(rootSeed)

  let wins = 0
  let failWearinessSum = 0
  let failCount = 0
  const lossTotals = emptyFleet()

  for (let i = 0; i < samples; i++) {
    const trial = simulateAssaultTrial(input, baseRng.fork(i + 1))
    if (trial.success) wins += 1
    if (!trial.success) {
      failCount += 1
      failWearinessSum += trial.failureWearinessGain
    }
    for (const type of Object.keys(input.fleet) as ShipType[]) {
      lossTotals[type] += Math.max(0, input.fleet[type] - trial.endFleet[type])
    }
  }

  const expectedLosses = emptyFleet()
  for (const type of Object.keys(expectedLosses) as ShipType[]) {
    expectedLosses[type] =
      samples > 0 ? Math.round((lossTotals[type] / samples) * 10) / 10 : 0
  }

  const avgFailWeariness = failCount > 0 ? failWearinessSum / failCount : 0

  return {
    successChance: samples > 0 ? wins / samples : 0,
    expectedLosses,
    launchWeariness: WAR_WEARINESS_ASSAULT_LAUNCH_GAIN,
    failureWearinessExtra: WAR_WEARINESS_FAILED_ASSAULT_GAIN,
    expectedWearinessOnLaunch: WAR_WEARINESS_ASSAULT_LAUNCH_GAIN,
    expectedWearinessIfFails:
      WAR_WEARINESS_ASSAULT_LAUNCH_GAIN +
      WAR_WEARINESS_FAILED_ASSAULT_GAIN +
      (failCount > 0 ? Math.round(avgFailWeariness - WAR_WEARINESS_FAILED_ASSAULT_GAIN) : 0),
    samples,
    deterministic: false,
    disclaimer: ASSAULT_FORECAST_DISCLAIMER,
  }
}