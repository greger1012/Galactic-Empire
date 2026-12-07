import { BUILDING_INFO, SHIP_INFO } from './constants'
import {
  canAfford,
  getBuildingCost,
  getBuildingLevel,
  getShipCost,
  getTotalShips,
} from './engine'
import { RESOURCE_TYPES, isAffordable } from './affordability'
import { canAffordEdictChange, enactEdictCreditCost, type ImperialEdict } from './edicts'
import { EDICT_ORDER } from './edicts'
import { canRefitAlloyPlating } from './alloyPlating'
import { getGreatWorkStartBlockReason, type GreatWorkId } from './greatWorks'
import { GREAT_WORK_DEFINITIONS } from './greatWorks'
import { getPacificationStabilizeCost } from './conquestReprisal'
import { getDefenseGridUpgradeCost, resolvePlanetDefenseGrid } from './borderRaids'
import { getGarrisonRaiseCost, resolvePlanetGarrison } from './insurrection'
import { TECHS, canResearch, type TechId } from './research'
import { getTechModifiers } from './research'
import { SeededRng } from './seededRandom'
import { getShipyardEnqueueBlockReason } from './shipyardQueue'
import { TITHE_ORDER, type TitheRate } from './tithe'
import {
  TRADE_BATCH_SIZES,
  TRADABLE_RESOURCES,
  canAffordTradeBuy,
  canAffordTradeSell,
  type TradableResource,
  type TradeBatchSize,
} from './tradeExchange'
import {
  canAcceptGuildOffer,
  canDeliverGuildContract,
} from './merchantGuild'
import { LOAN_PRINCIPAL_OPTIONS } from './treasuryLoans'
import {
  canTakeTreasuryLoan,
  isTreasuryLoanPrincipal,
} from './treasuryLoans'
import { DESIGNATION_CHANGE_CREDIT_COST, resolvePlanetDesignation } from './worldDesignation'
import { WORLD_DESIGNATION_ORDER, type WorldDesignationId } from './worldDesignation'
import { FLEET_BATTLE_DOCTRINE_ORDER, type FleetBattleDoctrine } from './doctrine'
import type { BuildingType, ResourceType, ShipType } from './types'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

type GameStore = ReturnType<typeof useGameStore.getState>

export type SimPlayerAction =
  | { kind: 'upgradeBuilding'; planetId: string; buildingType: BuildingType }
  | { kind: 'buildShip'; shipType: ShipType }
  | { kind: 'cancelQueuedShip'; orderId: string }
  | { kind: 'startResearch'; techId: TechId }
  | { kind: 'setTitheRate'; rate: TitheRate }
  | { kind: 'setImperialEdict'; edict: ImperialEdict }
  | { kind: 'setFleetBattleDoctrine'; doctrine: FleetBattleDoctrine }
  | { kind: 'refitAlloyPlating' }
  | { kind: 'buyOnExchange'; resource: TradableResource; batchSize: TradeBatchSize }
  | { kind: 'sellOnExchange'; resource: TradableResource; batchSize: TradeBatchSize }
  | { kind: 'stabilizeOccupation'; planetId: string }
  | { kind: 'raiseGarrison'; planetId: string }
  | { kind: 'raiseDefenseGrid'; planetId: string }
  | { kind: 'setPlanetDesignation'; planetId: string; designation: WorldDesignationId }
  | { kind: 'startGreatWork'; planetId: string; workId: GreatWorkId }
  | { kind: 'cancelGreatWork'; planetId: string }
  | { kind: 'takeTreasuryLoan'; principal: (typeof LOAN_PRINCIPAL_OPTIONS)[number] }
  | { kind: 'repayTreasuryLoanEarly' }
  | { kind: 'setStrategicReserveFloor'; resource: ResourceType; floor: number }
  | { kind: 'initiateInvasion'; planetId: string }
  | { kind: 'selectPlanet'; planetId: string }
  | { kind: 'acceptGuildContract'; offerId: string }
  | { kind: 'deliverGuildContract'; contractId: string }

function playerPlanets(state: ReturnType<typeof useGameStore.getState>) {
  return state.planets.filter((p) => p.owner === 'player')
}

export function collectLegalSimActions(state: ReturnType<typeof useGameStore.getState>): SimPlayerAction[] {
  const actions: SimPlayerAction[] = []
  const mods = getTechModifiers(state.research.researched)
  const battle = useBattleStore.getState()
  if (battle.battle?.active || battle.orbital?.active) {
    return actions
  }

  for (const planet of playerPlanets(state)) {
    actions.push({ kind: 'selectPlanet', planetId: planet.id })
    for (const buildingType of Object.keys(BUILDING_INFO) as BuildingType[]) {
      const info = BUILDING_INFO[buildingType]
      const level = getBuildingLevel(planet, buildingType)
      if (level >= info.maxLevel) continue
      const cost = getBuildingCost(buildingType, level, mods)
      if (isAffordable(state.resources, cost)) {
        actions.push({ kind: 'upgradeBuilding', planetId: planet.id, buildingType })
      }
    }

    const unrest = planet.occupationUnrest ?? 0
    if (unrest > 0) {
      const cost = getPacificationStabilizeCost(unrest)
      if (state.resources.credits >= cost) {
        actions.push({ kind: 'stabilizeOccupation', planetId: planet.id })
      }
    }

    const garrisonLevel = resolvePlanetGarrison(planet)
    const garrisonCost = getGarrisonRaiseCost(garrisonLevel)
    if (garrisonCost != null && state.resources.credits >= garrisonCost) {
      actions.push({ kind: 'raiseGarrison', planetId: planet.id })
    }

    const gridLevel = resolvePlanetDefenseGrid(planet)
    const gridCost = getDefenseGridUpgradeCost(gridLevel)
    if (gridCost != null) {
      const resourceCost = {
        minerals: gridCost.minerals,
        energy: 0,
        food: 0,
        credits: 0,
        alloys: gridCost.alloys,
      }
      if (canAfford(state.resources, resourceCost)) {
        actions.push({ kind: 'raiseDefenseGrid', planetId: planet.id })
      }
    }

    const currentDesignation = resolvePlanetDesignation(planet)
    for (const designation of WORLD_DESIGNATION_ORDER) {
      if (designation === currentDesignation) continue
      if (state.resources.credits >= DESIGNATION_CHANGE_CREDIT_COST) {
        actions.push({ kind: 'setPlanetDesignation', planetId: planet.id, designation })
      }
    }

    for (const workId of Object.keys(GREAT_WORK_DEFINITIONS) as GreatWorkId[]) {
      if (getGreatWorkStartBlockReason(planet, state.resources, workId) === null) {
        actions.push({ kind: 'startGreatWork', planetId: planet.id, workId })
      }
    }

    if (planet.greatWorkCyclesRemaining != null && planet.greatWorkCyclesRemaining > 0) {
      actions.push({ kind: 'cancelGreatWork', planetId: planet.id })
    }
  }

  for (const shipType of Object.keys(SHIP_INFO) as ShipType[]) {
    const block = getShipyardEnqueueBlockReason(
      state.planets,
      state.resources,
      state.shipyardBuild,
      shipType,
      state.research.researched
    )
    if (block === null || block === 'unaffordable') {
      const cost = getShipCost(shipType, mods)
      if (block === null && isAffordable(state.resources, cost)) {
        actions.push({ kind: 'buildShip', shipType })
      }
    }
  }

  for (const order of state.shipyardBuild.queue) {
    actions.push({ kind: 'cancelQueuedShip', orderId: order.id })
  }

  for (const tech of Object.values(TECHS)) {
    if (canResearch(tech, state.research.researched)) {
      actions.push({ kind: 'startResearch', techId: tech.id })
    }
  }

  for (const rate of TITHE_ORDER) {
    if (rate !== state.titheRate) {
      actions.push({ kind: 'setTitheRate', rate })
    }
  }

  const imperialEdict = state.imperialEdict
  for (const edict of EDICT_ORDER) {
    if (edict === imperialEdict) continue
    const cost = enactEdictCreditCost(imperialEdict, edict, state.edictCooldownCycles ?? 0)
    if (cost === null) continue
    if (canAffordEdictChange(imperialEdict, edict, state.edictCooldownCycles ?? 0, state.resources.credits)) {
      actions.push({ kind: 'setImperialEdict', edict })
    }
  }

  for (const doctrine of FLEET_BATTLE_DOCTRINE_ORDER) {
    if (doctrine !== state.fleetBattleDoctrine) {
      actions.push({ kind: 'setFleetBattleDoctrine', doctrine })
    }
  }

  if (canRefitAlloyPlating(state.resources, state.fleetAlloyPlating)) {
    actions.push({ kind: 'refitAlloyPlating' })
  }

  for (const resource of TRADABLE_RESOURCES) {
    for (const batchSize of TRADE_BATCH_SIZES) {
      if (canAffordTradeBuy(state.resources, resource, batchSize, state.tradePriceIndices)) {
        actions.push({ kind: 'buyOnExchange', resource, batchSize })
      }
      if (canAffordTradeSell(state.resources, resource, batchSize)) {
        actions.push({ kind: 'sellOnExchange', resource, batchSize })
      }
    }
  }

  if (canTakeTreasuryLoan(state.treasuryLoan, state.treasuryLoanLockoutCycles)) {
    for (const principal of LOAN_PRINCIPAL_OPTIONS) {
      if (isTreasuryLoanPrincipal(principal)) {
        actions.push({ kind: 'takeTreasuryLoan', principal })
      }
    }
  }

  const loan = state.treasuryLoan
  if (loan && state.resources.credits >= loan.remainingBalance) {
    actions.push({ kind: 'repayTreasuryLoanEarly' })
  }

  for (const resource of RESOURCE_TYPES) {
    const floor = state.strategicReserveFloors?.[resource] ?? 0
    const candidates = [0, floor + 25, Math.max(0, floor - 10), Math.floor(state.resources[resource] * 0.25)]
    for (const candidate of candidates) {
      if (candidate !== floor && Number.isFinite(candidate) && candidate >= 0) {
        actions.push({ kind: 'setStrategicReserveFloor', resource, floor: candidate })
      }
    }
  }

  if (getTotalShips(state.fleet) > 0) {
    for (const planet of state.planets) {
      if (planet.owner === 'enemy') {
        actions.push({ kind: 'initiateInvasion', planetId: planet.id })
      }
    }
  }

  for (const offer of state.merchantGuild.offers) {
    if (canAcceptGuildOffer(state.merchantGuild, offer.id, state.resources.credits)) {
      actions.push({ kind: 'acceptGuildContract', offerId: offer.id })
    }
  }
  for (const contract of state.merchantGuild.active) {
    if (canDeliverGuildContract(contract, state.resources)) {
      actions.push({ kind: 'deliverGuildContract', contractId: contract.id })
    }
  }

  return actions
}

export function applySimAction(store: GameStore, action: SimPlayerAction): void {
  switch (action.kind) {
    case 'upgradeBuilding':
      store.upgradeBuilding(action.planetId, action.buildingType)
      break
    case 'buildShip':
      store.buildShip(action.shipType)
      break
    case 'cancelQueuedShip':
      store.cancelQueuedShip(action.orderId)
      break
    case 'startResearch':
      store.startResearch(action.techId)
      break
    case 'setTitheRate':
      store.setTitheRate(action.rate)
      break
    case 'setImperialEdict':
      store.setImperialEdict(action.edict)
      break
    case 'setFleetBattleDoctrine':
      store.setFleetBattleDoctrine(action.doctrine)
      break
    case 'refitAlloyPlating':
      store.refitAlloyPlating()
      break
    case 'buyOnExchange':
      store.buyOnExchange(action.resource, action.batchSize)
      break
    case 'sellOnExchange':
      store.sellOnExchange(action.resource, action.batchSize)
      break
    case 'stabilizeOccupation':
      store.stabilizeOccupation(action.planetId)
      break
    case 'raiseGarrison':
      store.raiseGarrison(action.planetId)
      break
    case 'raiseDefenseGrid':
      store.raiseDefenseGrid(action.planetId)
      break
    case 'setPlanetDesignation':
      store.setPlanetDesignation(action.planetId, action.designation)
      break
    case 'startGreatWork':
      store.startGreatWork(action.planetId, action.workId)
      break
    case 'cancelGreatWork':
      store.cancelGreatWork(action.planetId)
      break
    case 'takeTreasuryLoan':
      store.takeTreasuryLoan(action.principal)
      break
    case 'repayTreasuryLoanEarly':
      store.repayTreasuryLoanEarly()
      break
    case 'setStrategicReserveFloor':
      store.setStrategicReserveFloor(action.resource, action.floor)
      break
    case 'initiateInvasion':
      store.initiateInvasion(action.planetId)
      break
    case 'selectPlanet':
      store.selectPlanet(action.planetId)
      break
    case 'acceptGuildContract':
      store.acceptGuildContract(action.offerId)
      break
    case 'deliverGuildContract':
      store.deliverGuildContract(action.contractId)
      break
    default:
      break
  }
}

export function resolveActiveCombat(rng: SeededRng): void {
  let battle = useBattleStore.getState()
  if (battle.orbital?.active) {
    if (battle.orbital.phase === 'doctrine') {
      useBattleStore.getState().commitOrbitalAssault()
    }
    battle = useBattleStore.getState()
    if (battle.orbital?.phase === 'tactical') {
      useBattleStore.getState().finishOrbitalTactical()
    }
    battle = useBattleStore.getState()
    const orbital = battle.orbital
    if (orbital?.phase === 'results') {
      if (rng.next() < 0.65) {
        useBattleStore.getState().proceedToGroundAssault()
        battle = useBattleStore.getState()
        const planetId = battle.battle?.planetId
        if (planetId && battle.battle?.active) {
          const roll = rng.next()
          const game = useGameStore.getState()
          if (roll < 0.55) {
            game.completeBattle(planetId, 0.35 + rng.next() * 0.55)
          } else if (roll < 0.8) {
            game.retreatBattle(planetId)
          } else {
            game.failBattle(planetId)
          }
        }
      } else {
        useBattleStore.getState().cancelOrbital()
      }
    }
  }

  battle = useBattleStore.getState()
  if (battle.battle?.active) {
    const planetId = battle.battle.planetId
    const roll = rng.next()
    const game = useGameStore.getState()
    if (roll < 0.5) {
      game.completeBattle(planetId, 0.4 + rng.next() * 0.5)
    } else if (roll < 0.75) {
      game.retreatBattle(planetId)
    } else {
      game.failBattle(planetId)
    }
  }
}

export function playRandomLegalActions(rng: SeededRng, maxActions: number): void {
  resolveActiveCombat(rng)
  const store = useGameStore.getState()
  if (store.gameOver) return
  if (useBattleStore.getState().battle?.active || useBattleStore.getState().orbital?.active) {
    resolveActiveCombat(rng)
    return
  }

  const legal = collectLegalSimActions(store)
  if (legal.length === 0) return

  const count = Math.min(maxActions, 1 + Math.floor(rng.next() * maxActions))
  for (let i = 0; i < count; i++) {
    const fresh = collectLegalSimActions(useGameStore.getState())
    if (fresh.length === 0) break
    const index = Math.floor(rng.next() * fresh.length)
    const action = fresh[Math.min(index, fresh.length - 1)]
    applySimAction(useGameStore.getState(), action)
    resolveActiveCombat(rng)
    if (useGameStore.getState().gameOver) break
    if (useBattleStore.getState().battle?.active || useBattleStore.getState().orbital?.active) {
      resolveActiveCombat(rng)
    }
  }
}