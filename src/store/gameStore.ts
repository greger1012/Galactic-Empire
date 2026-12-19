import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { lazyMandatePersistStorage } from '../game/mandatePersistStorage'
import { BUILDING_INFO, ENEMY_FACTIONS, PLANET_TYPE_INFO, SHIP_INFO, getPlanetMaxPopulation } from '../game/constants'
import {
  calculatePlanetDefense,
  canAfford,
  createEvent,
  getBuildingCost,
  getBuildingLevel,
  getEffectiveMaxPopulation,
  getFleetPower,
  getMinimumPopulation,
  getPopulationGrowthModifier,
  formatShipyardRequirementHint,
  getShipCost,
  getThroneNodeLevels,
  getTotalShips,
  subtractResources,
} from '../game/engine'
import { buildEconomyLedger, foundryInputShortageMessage } from '../game/economyLedger'
import { buildContentmentEnemyContext } from '../game/contentment'
import { getEconomyCycleSnapshot } from '../game/economyCycleSnapshot'
import {
  alloyPlatingRefitMessage,
  canRefitAlloyPlating,
  getAlloyPlatingCost,
} from '../game/alloyPlating'
import { conquestContentmentStart, tickPlanetContentment } from '../game/contentment'
import { createEmptyLedgerHistory, recordLedgerHistorySample } from '../game/ledgerHistory'
import { runFactionPulse } from '../game/factionPulse'
import { createInitialState } from '../game/initialState'
import { syncChronicleMandates } from '../game/chronicleMandates'
import { syncFrontierChronicles } from '../game/frontierChronicles'
import { spawnNextFrontierWave } from '../game/frontierGeneration'
import {
  SAVE_STORAGE_KEY,
  buildMandateSaveFile,
  downloadMandateSave,
  extractPersistedState,
  importSuccessEvent,
  mergePersistedSave,
  parseMandateSaveJson,
  type PersistedGameState,
} from '../game/saveFile'
import {
  PACIFICATION_STABILIZE_CYCLES,
  applyConquestReprisal,
  getPacificationStabilizeCost,
  OCCUPATION_UNREST_CYCLES,
  pacificationCompleteMessage,
  pacificationStabilizeMessage,
} from '../game/conquestReprisal'
import {
  buildConquestDossier,
  getEffectiveAegis,
  getSystemGarrisonBonus,
  suggestOrbitalDoctrine,
} from '../game/conquestAssessment'
import { type CombatBriefingId, DEFAULT_COMBAT_TUTORIAL } from '../game/combatTutorial'
import { TUTORIAL_STEPS } from '../game/tutorial'
import {
  EMPTY_TUTORIAL_SESSION,
  type TutorialSessionSignals,
} from '../game/tutorialProgress'
import { WIN_CHRONICLE } from '../game/lore'
import {
  TECHS,
  calculateResearchRate,
  canResearch,
  getTechModifiers,
  type TechId,
} from '../game/research'
import type { OrbitalEngagementResult } from '../battle/orbitalEngagement'
import {
  FOUNDING_SYSTEM_ID,
  chartAdjacentStarSystems,
  countEnemiesInSystem,
  getStarSystem,
} from '../game/starSystems'
import { canAdvanceMandateCycle } from '../game/mandateClock'
import { type FleetBattleDoctrine } from '../game/doctrine'
import {
  type FleetVeterancyPatch,
  computeFleetVeterancyPatch,
  fleetAnnihilationVeterancyPatch,
  getFleetVeterancyRank,
  isHighDefenseConquestThreat,
} from '../game/veterancy'
import {
  BREAD_AND_CIRCUSES_CYCLE_COST,
  DEFAULT_IMPERIAL_EDICT,
  EDICT_CHANGE_COOLDOWN_CYCLES,
  EDICT_LABELS,
  breadAndCircusesAffordable,
  breadAndCircusesSkippedMessage,
  canAffordEdictChange,
  edictChangeBlockedMessage,
  edictEnactedMessage,
  enactEdictCreditCost,
  type ImperialEdict,
} from '../game/edicts'
import { type TitheRate } from '../game/tithe'
import {
  LOAN_DEFAULT_CONTENTMENT_CYCLES,
  LOAN_LOCKOUT_CYCLES,
  computeLoanOffer,
  createActiveLoan,
  canTakeTreasuryLoan,
  earlyRepayBlockedMessage,
  earlyRepaySuccessMessage,
  isTreasuryLoanPrincipal,
  processLoanCyclePayment,
  takeLoanSuccessMessage,
  type TreasuryLoanPrincipal,
} from '../game/treasuryLoans'
import {
  DESIGNATION_CHANGE_CREDIT_COST,
  DESIGNATION_RETOOLING_CYCLES,
  WORLD_DESIGNATION_LABELS,
  designationChangeMessage,
  resolvePlanetDesignation,
  type WorldDesignationId,
} from '../game/worldDesignation'
import {
  GREAT_WORK_DEFINITIONS,
  greatWorkCancelMessage,
  greatWorkCancelRefund,
  greatWorkCompleteMessage,
  greatWorkStartMessage,
  getGreatWorkCost,
  getGreatWorkStartBlockReason,
  isGreatWorkInProgress,
  type GreatWorkId,
} from '../game/greatWorks'
import {
  DEFENSE_GRID_MAX_LEVEL,
  defenseGridRaisedMessage,
  getDefenseGridUpgradeCost,
  resolvePlanetDefenseGrid,
  tickBorderRaids,
} from '../game/borderRaids'
import {
  GARRISON_MAX_LEVEL,
  garrisonRaisedMessage,
  getGarrisonRaiseCost,
  insurrectionDangerMessage,
  insurrectionWarningMessage,
  planetRevoltMessage,
  resolvePlanetGarrison,
  resolvePlanetInsurrection,
  revoltPlanet,
  tickPlanetInsurrection,
} from '../game/insurrection'
import {
  driftTradePriceIndices,
  executeTradeBuy,
  executeTradeSell,
  type TradeBatchSize,
  type TradableResource,
} from '../game/tradeExchange'
import {
  addResources,
  cancelQueuedShipyardOrder,
  enqueueShipyardOrder,
  formatShipyardEnqueueBlock,
  getShipyardEnqueueBlockReason,
  shipyardBuildStartMessage,
  shipyardCancelRefundMessage,
  shipyardQueuedMessage,
  tickShipyardBuild,
} from '../game/shipyardQueue'
import {
  applyAssaultLaunchWeariness,
  applyFailedAssaultWeariness,
  applyHullLossWeariness,
  applyRaidBreachWeariness,
  resolveWarWeariness,
  resolveWarWearinessQuietCycles,
  tickWarWearinessDecay,
} from '../game/warWeariness'
import {
  GUILD_MAX_ACTIVE,
  acceptGuildOfferState,
  canAcceptGuildOffer,
  canDeliverGuildContract,
  deliverGuildContractResources,
  guildAcceptBlockedMessage,
  guildAcceptMessage,
  guildDeliverBlockedMessage,
  guildDeliverMessage,
  guildOfferStaleMessage,
  removeActiveGuildContract,
  tickMerchantGuild,
} from '../game/merchantGuild'
import { normalizeStrategicReserveFloors } from '../game/strategicReserves'
import {
  appendBattleReport,
  buildBorderRaidReport,
  buildMandateAssaultReport,
  fleetToShipCounts,
  type AssaultBattleDraft,
  type BattleForecastSnapshot,
  type BattleReport,
} from '../game/battleReports'
import type { OrbitalDoctrine } from '../battle/orbitalEngagement'
import type { BuildingType, Fleet, GameState, ResourceType, ShipType, StellarMapView } from '../game/types'
import { useBattleStore } from './battleStore'

function isHighDefenseConquestTarget(state: GameState, planetId: string): boolean {
  const mods = getTechModifiers(state.research.researched)
  const dossier = buildConquestDossier(state, planetId, state.fleet, mods)
  return dossier ? isHighDefenseConquestThreat(dossier.threatTier) : false
}

function fleetVeterancyEvents(
  patch: FleetVeterancyPatch
): GameState['events'] {
  if (!patch.rankChangeMessage) return []
  return [createEvent('info', patch.rankChangeMessage)]
}

function enemyLegionsAlive(): number | undefined {
  const battle = useBattleStore.getState().battle
  if (!battle) return undefined
  return battle.units.filter(
    (u) => u.team === 'enemy' && u.state !== 'dead' && u.state !== 'dying'
  ).length
}

function withBattleReportOnPrimaryEvent(
  events: GameState['events'],
  reportId: string
): GameState['events'] {
  if (events.length === 0) return events
  const [first, ...rest] = events
  if (first.battleReportId) return events
  return [{ ...first, battleReportId: reportId }, ...rest]
}

function commitMandateReport(
  state: GameState & { pendingAssaultDraft: AssaultBattleDraft | null },
  planetId: string,
  params: Omit<
    Parameters<typeof buildMandateAssaultReport>[0],
    'draft' | 'playerFleetAfter' | 'veterancyXpAfter'
  > & {
    playerFleetAfter: Fleet
    veterancyXpAfter: number
  }
): { battleReports: BattleReport[]; report: BattleReport | null; draft: AssaultBattleDraft | null } {
  const draft = state.pendingAssaultDraft
  if (!draft || draft.planetId !== planetId) {
    return { battleReports: state.battleReports, report: null, draft: null }
  }
  const report = buildMandateAssaultReport({
    draft,
    playerFleetAfter: params.playerFleetAfter,
    veterancyXpAfter: params.veterancyXpAfter,
    outcome: params.outcome,
    conquered: params.conquered,
    defenderLegionsAfter: params.defenderLegionsAfter ?? enemyLegionsAlive(),
    groundSurvivalPercent: params.groundSurvivalPercent,
  })
  return {
    battleReports: appendBattleReport(state.battleReports, report),
    report,
    draft: null,
  }
}

interface GameActions {
  selectPlanet: (planetId: string) => void
  selectStarSystem: (systemId: string) => void
  setStellarMapView: (view: StellarMapView) => void
  upgradeBuilding: (planetId: string, buildingType: BuildingType) => void
  buildShip: (shipType: ShipType) => void
  cancelQueuedShip: (orderId: string) => void
  startResearch: (techId: TechId) => void
  initiateInvasion: (planetId: string) => void
  completeBattle: (planetId: string, survivalRatio: number) => void
  retreatBattle: (planetId: string) => void
  failBattle: (planetId: string) => void
  advanceTick: () => void
  togglePause: () => void
  resetGame: () => void
  setEmpireName: (name: string) => void
  setTitheRate: (rate: TitheRate) => void
  setImperialEdict: (edict: ImperialEdict) => void
  setFleetBattleDoctrine: (doctrine: FleetBattleDoctrine) => void
  refitAlloyPlating: () => void
  buyOnExchange: (resource: TradableResource, batchSize: TradeBatchSize) => void
  sellOnExchange: (resource: TradableResource, batchSize: TradeBatchSize) => void
  dismissMandateGuide: () => void
  reopenMandateGuide: () => void
  dismissVictoryBanner: () => void
  advanceTutorial: () => void
  retreatTutorial: () => void
  completeTutorial: () => void
  skipTutorial: () => void
  reopenTutorial: () => void
  markTutorialStockpileViewed: () => void
  markTutorialLedgerOpened: () => void
  dismissCombatBriefing: (id: CombatBriefingId) => void
  resetCombatBriefings: () => void
  applyOrbitalEngagementResult: (
    losses: Partial<Fleet>,
    result: OrbitalEngagementResult,
    planetName: string,
    planetId: string,
    orbitalDoctrine?: OrbitalDoctrine
  ) => void
  noteGroundBattleStarted: (defenderLegions: number) => void
  setCachedAssaultForecast: (planetId: string, snapshot: BattleForecastSnapshot) => void
  cancelOrbitalApproach: () => void
  cancelOrbitalApproachAfterAnnihilation: (planetName: string) => void
  stabilizeOccupation: (planetId: string) => void
  raiseGarrison: (planetId: string) => void
  raiseDefenseGrid: (planetId: string) => void
  setPlanetDesignation: (planetId: string, designation: WorldDesignationId) => void
  startGreatWork: (planetId: string, workId: GreatWorkId) => void
  cancelGreatWork: (planetId: string) => void
  exportMandateSave: () => void
  importMandateSave: (rawJson: string) => boolean
  takeTreasuryLoan: (principal: TreasuryLoanPrincipal) => void
  repayTreasuryLoanEarly: () => void
  setStrategicReserveFloor: (resource: ResourceType, floor: number) => void
  acceptGuildContract: (offerId: string) => void
  deliverGuildContract: (contractId: string) => void
}

interface SessionUIState {
  /** Updated on autosave (localStorage) and manual export this session; not persisted. */
  lastSavedAtMs: number | null
  /** Session-only mandate clock pause; not included in saves. */
  paused: boolean
  /** In-progress mandate assault telemetry for the next battle report. */
  pendingAssaultDraft: AssaultBattleDraft | null
  /** Last assault-forecast panel numbers for the selected target (UI session only). */
  cachedAssaultForecast: { planetId: string; snapshot: BattleForecastSnapshot } | null
  /** Session-only guided tutorial milestones; not persisted. */
  tutorialSession: TutorialSessionSignals
}

type GameStore = GameState & GameActions & SessionUIState

function chroniclePatch(state: GameState, partial: Partial<GameState>): Partial<GameState> {
  const merged = { ...state, ...partial } as GameState
  const imperial = syncChronicleMandates(merged)
  const merged2 = { ...merged, ...imperial } as GameState
  const frontier = syncFrontierChronicles(merged2)
  return { ...partial, ...imperial, ...frontier }
}

function applyFleetCasualties(fleet: Fleet, casualtyRate: number): Fleet {
  const result = { ...fleet }
  for (const type of Object.keys(result) as ShipType[]) {
    const loss = Math.floor(result[type] * casualtyRate)
    result[type] = Math.max(0, result[type] - loss)
  }
  return result
}

function applyFleetCasualtiesFromPartial(fleet: Fleet, losses: Partial<Fleet>): Fleet {
  const result = { ...fleet }
  for (const type of Object.keys(losses) as ShipType[]) {
    const loss = losses[type] ?? 0
    result[type] = Math.max(0, result[type] - loss)
  }
  return result
}

function conquerPlanet(
  planets: GameState['planets'],
  planetId: string,
  mods: ReturnType<typeof getTechModifiers>
): GameState['planets'] {
  return planets.map((p) => {
    if (p.id !== planetId) return p
    const conquered = {
      ...p,
      owner: 'player' as const,
      enemyFaction: undefined,
      population: Math.max(
        getMinimumPopulation(p),
        Math.floor(p.population * (0.35 + PLANET_TYPE_INFO[p.type].survivability * 0.25))
      ),
      maxPopulation: getPlanetMaxPopulation(p.type, Math.max(p.maxPopulation, 3000)),
    }
    return {
      ...conquered,
      defenseRating: calculatePlanetDefense(conquered, mods),
      occupationUnrest: OCCUPATION_UNREST_CYCLES,
      contentment: conquestContentmentStart(),
    }
  })
}

export const useGameStore = create<GameStore>()(
  persist<GameStore, [], [], PersistedGameState>(
    (set, get) => ({
      ...createInitialState(),
      lastSavedAtMs: null,
      paused: false,
      pendingAssaultDraft: null,
      cachedAssaultForecast: null,
      tutorialSession: { ...EMPTY_TUTORIAL_SESSION },

      selectPlanet: (planetId) => {
        const planet = get().planets.find((p) => p.id === planetId)
        set({
          selectedPlanetId: planetId,
          ...(planet?.systemId
            ? { selectedSystemId: planet.systemId, stellarMapView: 'system' as const }
            : {}),
        })
      },

      selectStarSystem: (systemId) => {
        const system = getStarSystem(get(), systemId)
        if (!system?.charted) return
        const inSystem = get().planets.filter(
          (p) => (p.systemId ?? FOUNDING_SYSTEM_ID) === systemId
        )
        const preferred =
          inSystem.find((p) => p.id === get().selectedPlanetId) ??
          inSystem.find((p) => p.owner === 'player') ??
          inSystem[0]
        set({
          selectedSystemId: systemId,
          stellarMapView: 'system',
          ...(preferred ? { selectedPlanetId: preferred.id } : {}),
        })
      },

      setStellarMapView: (view) => set({ stellarMapView: view }),

      upgradeBuilding: (planetId, buildingType) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || planet.owner !== 'player') return

        const currentLevel = getBuildingLevel(planet, buildingType)
        const info = BUILDING_INFO[buildingType]
        if (currentLevel >= info.maxLevel) return

        const mods = getTechModifiers(state.research.researched)
        const cost = getBuildingCost(buildingType, currentLevel, mods)
        if (!canAfford(state.resources, cost)) return

        const planets = state.planets.map((p) => {
          if (p.id !== planetId) return p
          const existing = p.buildings.find((b) => b.type === buildingType)
          const buildings = existing
            ? p.buildings.map((b) =>
                b.type === buildingType ? { ...b, level: b.level + 1 } : b
              )
            : [...p.buildings, { type: buildingType, level: 1 }]
          const updated = { ...p, buildings }
          return { ...updated, defenseRating: calculatePlanetDefense(updated, mods) }
        })

        set(
          chroniclePatch(state, {
            resources: subtractResources(state.resources, cost),
            planets,
            events: [
              createEvent(
                'success',
                `Infrastructure upgraded: ${info.name} now at tier ${currentLevel + 1} on ${planet.name}.`
              ),
              ...state.events.slice(0, 49),
            ],
          })
        )
      },

      buildShip: (shipType) => {
        const state = get()
        const block = getShipyardEnqueueBlockReason(
          state.planets,
          state.resources,
          state.shipyardBuild,
          shipType,
          state.research.researched
        )

        if (block) {
          const message = formatShipyardEnqueueBlock(block, shipType)
          if (block === 'tier') {
            const hint = formatShipyardRequirementHint(shipType, state.planets)
            set({
              events: [
                createEvent(
                  'warning',
                  `${SHIP_INFO[shipType].name} requires a higher Void Forge tier. ${hint || message}`
                ),
                ...state.events.slice(0, 49),
              ],
            })
          } else if (block === 'no_shipyard' || block === 'queue_full') {
            set({
              events: [
                createEvent('warning', message),
                ...state.events.slice(0, 49),
              ],
            })
          }
          return
        }

        const cost = getShipCost(shipType, getTechModifiers(state.research.researched))
        const nextBuild = enqueueShipyardOrder(state.shipyardBuild, shipType, cost)
        const startedNow =
          nextBuild.current?.shipType === shipType &&
          state.shipyardBuild.current == null &&
          state.shipyardBuild.pendingStart == null

        const newEvents = [
          createEvent(
            'success',
            startedNow ? shipyardBuildStartMessage(shipType) : shipyardQueuedMessage(shipType)
          ),
          ...state.events.slice(0, 49),
        ]

        set(
          chroniclePatch(state, {
            resources: subtractResources(state.resources, cost),
            shipyardBuild: nextBuild,
            events: newEvents,
          })
        )
      },

      cancelQueuedShip: (orderId) => {
        const state = get()
        const { build, cancelled } = cancelQueuedShipyardOrder(state.shipyardBuild, orderId)
        if (!cancelled) return

        set(
          chroniclePatch(state, {
            resources: addResources(state.resources, cancelled.paidCost),
            shipyardBuild: build,
            events: [
              createEvent('info', shipyardCancelRefundMessage(cancelled.shipType)),
              ...state.events.slice(0, 49),
            ],
          })
        )
      },

      startResearch: (techId) => {
        const state = get()
        const tech = TECHS[techId]
        if (!tech || !canResearch(tech, state.research.researched)) return
        if (state.research.current === techId) return

        set({
          research: { ...state.research, current: techId, progress: 0 },
          events: [
            createEvent('info', `Noospheric inquiry begun: ${tech.name}.`),
            ...state.events.slice(0, 49),
          ],
        })
      },

      initiateInvasion: (planetId) => {
        const state = get()
        const target = state.planets.find((p) => p.id === planetId)
        if (!target || target.owner !== 'enemy') return

        const totalShips = getTotalShips(state.fleet)
        if (totalShips === 0) {
          set({
            events: [
              createEvent(
                'warning',
                'The void armada stands empty. Commission voidships before issuing a mandate of conquest.'
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const faction = target.enemyFaction
          ? ENEMY_FACTIONS.find((f) => f.id === target.enemyFaction)
          : undefined

        const mods = getTechModifiers(state.research.researched)
        const garrisonBonus = getSystemGarrisonBonus(
          state.planets,
          target.systemId ?? FOUNDING_SYSTEM_ID,
          target.id
        )
        const effectiveAegis = getEffectiveAegis(target, state.planets)
        const { doctrine: suggestedDoctrine } = suggestOrbitalDoctrine(
          state.fleet,
          effectiveAegis,
          mods
        )

        const wearinessLaunch = applyAssaultLaunchWeariness(state)

        const forecastFromUi =
          state.cachedAssaultForecast?.planetId === planetId
            ? state.cachedAssaultForecast.snapshot
            : undefined

        const pendingAssaultDraft: AssaultBattleDraft = {
          planetId,
          planetName: target.name,
          enemyFactionId: target.enemyFaction,
          cycle: state.tickCount,
          playerFleetBefore: fleetToShipCounts(state.fleet),
          fleetBattleDoctrine: state.fleetBattleDoctrine,
          veterancyXpBefore: state.fleetBattleXp,
          veterancyRankBefore: getFleetVeterancyRank(state.fleetBattleXp).id,
          defenseRating: effectiveAegis,
          defenseGridLevel: resolvePlanetDefenseGrid(target),
          garrisonLevel: resolvePlanetGarrison(target),
          orbitalDoctrine: suggestedDoctrine,
          forecast: forecastFromUi,
        }

        set({
          mandateGuide: { ...state.mandateGuide, invasionIssued: true },
          warWeariness: wearinessLaunch.warWeariness,
          warWearinessQuietCycles: wearinessLaunch.warWearinessQuietCycles,
          pendingAssaultDraft,
          events: [
            ...wearinessLaunch.events,
            ...state.events.slice(0, 49 - wearinessLaunch.events.length),
          ].slice(0, 50),
        })

        useBattleStore.getState().startOrbital(
          {
            planetId,
            planetName: target.name,
            planetType: target.type,
            enemyFactionId: target.enemyFaction,
            enemyColor: faction?.color ?? '#ff6b6b',
            fleetPower: getFleetPower(state.fleet, mods),
            defenseRating: effectiveAegis,
            garrisonBonus,
            mods,
            frontierWave: target.frontierWave ?? 0,
            isFrontierBoss: target.isFrontierBoss ?? false,
          },
          effectiveAegis,
          suggestedDoctrine
        )
      },

      applyOrbitalEngagementResult: (losses, result, planetName, planetId, orbitalDoctrine) => {
        const state = get()
        const fleetBefore = state.fleet
        const newFleet = applyFleetCasualtiesFromPartial(state.fleet, losses)
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, newFleet)
        let pendingAssaultDraft = state.pendingAssaultDraft
        if (pendingAssaultDraft && pendingAssaultDraft.planetId === planetId) {
          pendingAssaultDraft = {
            ...pendingAssaultDraft,
            orbitalResult: result,
            orbitalDoctrine: orbitalDoctrine ?? pendingAssaultDraft.orbitalDoctrine,
            playerFleetAfterOrbital: fleetToShipCounts(newFleet),
          }
        }
        const outcomeLabel =
          result.outcome === 'decisive'
            ? 'Decisive void victory'
            : result.outcome === 'repulsed'
              ? 'Orbital repulse'
              : 'Contested orbital lanes'
        const highDefense = isHighDefenseConquestTarget(state, planetId)
        const veterancyPatch = computeFleetVeterancyPatch(
          state.fleetBattleXp,
          result.outcome === 'repulsed' ? 'defeat' : 'victory',
          highDefense,
          newFleet
        )
        const veterancyEvents = fleetVeterancyEvents(veterancyPatch)

        set({
          fleet: newFleet,
          fleetBattleXp: veterancyPatch.fleetBattleXp,
          warWeariness: hullWeariness.warWeariness,
          pendingAssaultDraft,
          events: [
            createEvent(
              'info',
              `${outcomeLabel} at ${planetName}. ${result.chronicle} Aegis erosion ${Math.round(result.defenseSuppression * 100)}%.`
            ),
            ...hullWeariness.events,
            ...veterancyEvents,
            ...state.events.slice(0, 49),
          ].slice(0, 50),
        })
      },

      noteGroundBattleStarted: (defenderLegions) => {
        const state = get()
        const draft = state.pendingAssaultDraft
        if (!draft) return
        set({
          pendingAssaultDraft: {
            ...draft,
            defenderLegionsBefore: defenderLegions,
          },
        })
      },

      setCachedAssaultForecast: (planetId, snapshot) => {
        set({ cachedAssaultForecast: { planetId, snapshot } })
      },

      cancelOrbitalApproach: () => {
        const state = get()
        const fleetBefore = state.fleet
        const newFleet = applyFleetCasualties(state.fleet, 0.12)
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, newFleet)
        const abortPlanetId = state.pendingAssaultDraft?.planetId ?? ''
        const committed = commitMandateReport(state, abortPlanetId, {
          outcome: 'orbitalAbort',
          playerFleetAfter: newFleet,
          veterancyXpAfter: state.fleetBattleXp,
        })
        let events: GameState['events'] = [
          createEvent(
            'warning',
            'Orbital approach broken off. Escort screens lost in the withdrawal.'
          ),
          ...hullWeariness.events,
          ...state.events.slice(0, 49),
        ]
        if (committed.report) {
          events = withBattleReportOnPrimaryEvent(events, committed.report.id)
        }
        set({
          fleet: newFleet,
          warWeariness: hullWeariness.warWeariness,
          battleReports: committed.battleReports,
          pendingAssaultDraft: committed.draft,
          events: events.slice(0, 50),
        })
      },

      cancelOrbitalApproachAfterAnnihilation: (planetName) => {
        const state = get()
        const fleetBefore = state.fleet
        const emptyFleet = { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 }
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, emptyFleet)
        const veterancyPatch = fleetAnnihilationVeterancyPatch(state.fleetBattleXp)
        const veterancyEvents = fleetVeterancyEvents(veterancyPatch)
        const planetId = state.pendingAssaultDraft?.planetId ?? ''
        const committed = commitMandateReport(state, planetId, {
          outcome: 'orbitalAnnihilation',
          playerFleetAfter: emptyFleet,
          veterancyXpAfter: veterancyPatch.fleetBattleXp,
        })
        let events: GameState['events'] = [
          createEvent(
            'danger',
            `The void armada was annihilated in orbit above ${planetName}. Mandate assault aborted.`
          ),
          ...hullWeariness.events,
          ...veterancyEvents,
          ...state.events.slice(0, 49),
        ]
        if (committed.report) {
          events = withBattleReportOnPrimaryEvent(events, committed.report.id)
        }
        set({
          fleet: emptyFleet,
          fleetBattleXp: veterancyPatch.fleetBattleXp,
          warWeariness: hullWeariness.warWeariness,
          battleReports: committed.battleReports,
          pendingAssaultDraft: committed.draft,
          events: events.slice(0, 50),
        })
      },

      stabilizeOccupation: (planetId) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || planet.owner !== 'player') return

        const unrest = planet.occupationUnrest ?? 0
        if (unrest <= 0) return

        const cost = getPacificationStabilizeCost(unrest)
        if (state.resources.credits < cost) {
          set({
            events: [
              createEvent(
                'warning',
                `Insufficient sovereign marks to rush stabilizers on ${planet.name} (need ⚜️${cost}).`
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const nextUnrest = Math.max(0, unrest - PACIFICATION_STABILIZE_CYCLES)
        const planets = state.planets.map((p) =>
          p.id === planetId
            ? {
                ...p,
                occupationUnrest: nextUnrest > 0 ? nextUnrest : undefined,
              }
            : p
        )

        const resources = {
          ...state.resources,
          credits: state.resources.credits - cost,
        }

        const events = [
          createEvent(
            nextUnrest === 0 ? 'success' : 'info',
            pacificationStabilizeMessage(planet.name, nextUnrest)
          ),
          ...(nextUnrest === 0
            ? [createEvent('success', pacificationCompleteMessage(planet.name))]
            : []),
          ...state.events.slice(0, 49),
        ]

        set(chroniclePatch(state, { planets, resources, events }))
      },

      raiseGarrison: (planetId) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || planet.owner !== 'player') return

        const level = resolvePlanetGarrison(planet)
        const cost = getGarrisonRaiseCost(level)
        if (cost === null) return
        if (state.resources.credits < cost) {
          set({
            events: [
              createEvent(
                'warning',
                `Insufficient sovereign marks to raise the garrison on ${planet.name} (need ⚜️${cost}).`
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const nextLevel = Math.min(GARRISON_MAX_LEVEL, level + 1)
        const planets = state.planets.map((p) =>
          p.id === planetId ? { ...p, garrison: nextLevel } : p
        )
        const resources = {
          ...state.resources,
          credits: state.resources.credits - cost,
        }
        const events = [
          createEvent('success', garrisonRaisedMessage(planet.name, nextLevel, cost)),
          ...state.events.slice(0, 49),
        ]
        set(chroniclePatch(state, { planets, resources, events }))
      },

      raiseDefenseGrid: (planetId) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || planet.owner !== 'player') return

        const level = resolvePlanetDefenseGrid(planet)
        const cost = getDefenseGridUpgradeCost(level)
        if (cost === null) return

        const resourceCost = {
          minerals: cost.minerals,
          energy: 0,
          food: 0,
          credits: 0,
          alloys: cost.alloys,
        }
        if (!canAfford(state.resources, resourceCost)) {
          set({
            events: [
              createEvent(
                'warning',
                `Insufficient strata stock to raise the Planetary Defense Grid on ${planet.name} (need ⛏️${cost.minerals}, 🔩${cost.alloys}).`
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const nextLevel = Math.min(DEFENSE_GRID_MAX_LEVEL, level + 1)
        const planets = state.planets.map((p) =>
          p.id === planetId ? { ...p, defenseGrid: nextLevel } : p
        )
        const resources = subtractResources(state.resources, resourceCost)
        const events = [
          createEvent('success', defenseGridRaisedMessage(planet.name, nextLevel)),
          ...state.events.slice(0, 49),
        ]
        set(chroniclePatch(state, { planets, resources, events }))
      },

      setPlanetDesignation: (planetId, designation) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || planet.owner !== 'player') return

        const current = resolvePlanetDesignation(planet)
        if (current === designation) return

        if (state.resources.credits < DESIGNATION_CHANGE_CREDIT_COST) {
          set({
            events: [
              createEvent(
                'warning',
                `Insufficient sovereign marks to retool ${planet.name} as ${WORLD_DESIGNATION_LABELS[designation]} (need ⚜️${DESIGNATION_CHANGE_CREDIT_COST}).`
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const planets = state.planets.map((p) =>
          p.id === planetId
            ? {
                ...p,
                worldDesignation: designation,
                designationRetooling: DESIGNATION_RETOOLING_CYCLES,
              }
            : p
        )
        const resources = {
          ...state.resources,
          credits: state.resources.credits - DESIGNATION_CHANGE_CREDIT_COST,
        }
        const events = [
          createEvent(
            'info',
            designationChangeMessage(
              planet.name,
              WORLD_DESIGNATION_LABELS[designation],
              DESIGNATION_RETOOLING_CYCLES
            )
          ),
          ...state.events.slice(0, 49),
        ]
        set(chroniclePatch(state, { planets, resources, events }))
      },

      startGreatWork: (planetId, workId) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet) return

        const block = getGreatWorkStartBlockReason(planet, state.resources, workId)
        if (block) {
          set({
            events: [
              createEvent('warning', block),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }

        const def = GREAT_WORK_DEFINITIONS[workId]
        const cost = getGreatWorkCost(workId)
        const planets = state.planets.map((p) =>
          p.id === planetId
            ? {
                ...p,
                greatWorkId: workId,
                greatWorkCyclesRemaining: def.cycles,
              }
            : p
        )
        const resources = subtractResources(state.resources, cost)
        const events = [
          createEvent(
            'info',
            greatWorkStartMessage(planet.name, def.name, def.cycles)
          ),
          ...state.events.slice(0, 49),
        ]
        set(chroniclePatch(state, { planets, resources, events }))
      },

      cancelGreatWork: (planetId) => {
        const state = get()
        const planet = state.planets.find((p) => p.id === planetId)
        if (!planet || !isGreatWorkInProgress(planet)) return

        const workId = planet.greatWorkId as GreatWorkId
        const def = GREAT_WORK_DEFINITIONS[workId]
        const refund = greatWorkCancelRefund(workId)
        const planets = state.planets.map((p) =>
          p.id === planetId
            ? {
                ...p,
                greatWorkId: undefined,
                greatWorkCyclesRemaining: undefined,
              }
            : p
        )
        const resources = {
          ...state.resources,
          minerals: state.resources.minerals + refund.minerals,
          energy: state.resources.energy + refund.energy,
          food: state.resources.food + refund.food,
          credits: state.resources.credits + refund.credits,
          alloys: state.resources.alloys + refund.alloys,
        }
        const events = [
          createEvent('warning', greatWorkCancelMessage(planet.name, def.name)),
          ...state.events.slice(0, 49),
        ]
        set(chroniclePatch(state, { planets, resources, events }))
      },

      completeBattle: (planetId, survivalRatio) => {
        const state = get()
        const target = state.planets.find((p) => p.id === planetId)
        if (!target) return

        const bossDefeated = target.isFrontierBoss === true
        const conqueredFaction = target.enemyFaction
        const casualtyRate = Math.min(0.7, Math.max(0.1, 1 - survivalRatio * 0.85))
        const fleetBefore = state.fleet
        const newFleet = applyFleetCasualties(state.fleet, casualtyRate)
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, newFleet)
        const highDefense = isHighDefenseConquestTarget(state, planetId)
        const veterancyPatch = computeFleetVeterancyPatch(
          state.fleetBattleXp,
          'victory',
          highDefense,
          newFleet
        )
        const veterancyEvents = fleetVeterancyEvents(veterancyPatch)
        let planets = conquerPlanet(
          state.planets,
          planetId,
          getTechModifiers(state.research.researched)
        )
        let gameWon = state.gameWon
        let victoryKind = state.victoryKind
        let frontier = state.frontier
        let starSystems = state.starSystems
        let spawnEvents: typeof state.events = []

        if (conqueredFaction) {
          const reprisal = applyConquestReprisal(
            planets,
            { ...target, enemyFaction: conqueredFaction },
            state.tickCount
          )
          planets = reprisal.planets
          spawnEvents = reprisal.events
        }

        const systemId = target.systemId ?? FOUNDING_SYSTEM_ID
        const enemiesInSystem = countEnemiesInSystem(planets, systemId)
        const foundingEnemies = countEnemiesInSystem(planets, FOUNDING_SYSTEM_ID)

        const firstSectorConquest = foundingEnemies === 0 && !state.gameWon
        if (foundingEnemies === 0 && victoryKind !== 'mastery') {
          gameWon = true
          if (!victoryKind) victoryKind = 'conquest'
        }

        if (enemiesInSystem === 0) {
          const system = getStarSystem(state, systemId)
          if (system) {
            const systemFrontier = {
              wave: system.frontierWave,
              sectorSeed: system.sectorSeed,
            }
            const spawned = spawnNextFrontierWave(planets, systemFrontier, systemId)
            planets = spawned.planets
            frontier = {
              ...frontier,
              wave: Math.max(frontier.wave, spawned.frontier.wave),
            }
            starSystems = starSystems.map((s) =>
              s.id === systemId ? { ...s, frontierWave: spawned.frontier.wave } : s
            )
            spawnEvents = spawned.events

            const chartedBefore = starSystems.filter((s) => s.charted).length
            const charted = chartAdjacentStarSystems(systemId, starSystems, planets)
            starSystems = charted.starSystems
            planets = charted.planets
            spawnEvents = [...spawnEvents, ...charted.events]
            const chartedAfter = starSystems.filter((s) => s.charted).length
            if (chartedBefore === 1 && chartedAfter > 1) {
              spawnEvents = [
                createEvent(
                  'success',
                  'Hyperlane surveys complete — neighboring stars enter the mandate chart. Follow Imperial Cartography on the Stellar Cartograph.'
                ),
                ...spawnEvents,
              ]
            }
          }
        }

        const reportCommit = commitMandateReport(state, planetId, {
          outcome: 'victory',
          conquered: true,
          playerFleetAfter: newFleet,
          veterancyXpAfter: veterancyPatch.fleetBattleXp,
          groundSurvivalPercent: Math.round(survivalRatio * 100),
        })

        const events = [
          createEvent(
            'success',
            bossDefeated
              ? `Apex shattered. ${target.name} falls — the void frontier staggers.`
              : `Mandate secured. ${target.name} now acknowledges Throne law.`
          ),
          createEvent(
            'info',
            `Pacification edicts on ${target.name}: ${OCCUPATION_UNREST_CYCLES} mandate cycles at ${Math.round(0.68 * 100)}% output unless stabilizers are rushed.`
          ),
          ...veterancyEvents,
          ...spawnEvents,
          ...state.events.slice(0, 49),
        ]

        const chronicle = bossDefeated
          ? {
              ...state.chronicle,
              bossesDefeated: state.chronicle.bossesDefeated + 1,
            }
          : state.chronicle

        if (firstSectorConquest && victoryKind === 'conquest') {
          events.unshift(createEvent('success', WIN_CHRONICLE))
        }

        let mergedEvents = [...hullWeariness.events, ...events]
        if (reportCommit.report) {
          const victoryIndex = mergedEvents.findIndex((e) =>
            /Mandate secured|Apex shattered/.test(e.message)
          )
          if (victoryIndex >= 0) {
            const tagged = { ...mergedEvents[victoryIndex], battleReportId: reportCommit.report.id }
            mergedEvents = [
              ...mergedEvents.slice(0, victoryIndex),
              tagged,
              ...mergedEvents.slice(victoryIndex + 1),
            ]
          }
        }

        set({
          ...chroniclePatch(
            { ...state, chronicle },
            {
              fleet: newFleet,
              fleetBattleXp: veterancyPatch.fleetBattleXp,
              warWeariness: hullWeariness.warWeariness,
              planets,
              starSystems,
              frontier,
              battleReports: reportCommit.battleReports,
              events: mergedEvents.slice(0, 50),
              gameWon,
              victoryKind,
              chronicle,
              victoryBannerDismissed: firstSectorConquest
                ? false
                : state.victoryBannerDismissed,
            }
          ),
          pendingAssaultDraft: reportCommit.draft,
        })
      },

      retreatBattle: (planetId) => {
        const state = get()
        const target = state.planets.find((p) => p.id === planetId)
        const planetName = target?.name ?? 'the planet'

        const fleetBefore = state.fleet
        const newFleet = applyFleetCasualties(state.fleet, 0.35)
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, newFleet)
        const reportCommit = commitMandateReport(state, planetId, {
          outcome: 'withdrawal',
          playerFleetAfter: newFleet,
          veterancyXpAfter: state.fleetBattleXp,
        })
        useBattleStore.getState().endBattle()

        let events: GameState['events'] = [
          createEvent(
            'warning',
            `Strategic withdrawal from ${planetName}. Ground legions recalled to the void.`
          ),
          ...hullWeariness.events,
          ...state.events.slice(0, 49),
        ]
        if (reportCommit.report) {
          events = withBattleReportOnPrimaryEvent(events, reportCommit.report.id)
        }
        set({
          fleet: newFleet,
          warWeariness: hullWeariness.warWeariness,
          battleReports: reportCommit.battleReports,
          pendingAssaultDraft: reportCommit.draft,
          events: events.slice(0, 50),
        })
      },

      failBattle: (planetId) => {
        const state = get()
        const target = state.planets.find((p) => p.id === planetId)
        const planetName = target?.name ?? 'the planet'

        const fleetBefore = state.fleet
        const newFleet = applyFleetCasualties(state.fleet, 0.75)
        const hullWeariness = applyHullLossWeariness(state, fleetBefore, newFleet)
        const failedWeariness = applyFailedAssaultWeariness({
          ...state,
          warWeariness: hullWeariness.warWeariness,
        })
        const veterancyPatch = computeFleetVeterancyPatch(
          state.fleetBattleXp,
          'defeat',
          false,
          newFleet
        )
        const veterancyEvents = fleetVeterancyEvents(veterancyPatch)

        const reportCommit = commitMandateReport(state, planetId, {
          outcome: 'defeat',
          playerFleetAfter: newFleet,
          veterancyXpAfter: veterancyPatch.fleetBattleXp,
          groundSurvivalPercent: 0,
        })

        let events: GameState['events'] = [
          createEvent(
            'danger',
            `Mandate broken at ${planetName}. The assault cadre has been annihilated.`
          ),
          ...hullWeariness.events,
          ...failedWeariness.events,
          ...veterancyEvents,
          ...state.events.slice(0, 49),
        ]
        if (reportCommit.report) {
          events = withBattleReportOnPrimaryEvent(events, reportCommit.report.id)
        }

        set({
          fleet: newFleet,
          fleetBattleXp: veterancyPatch.fleetBattleXp,
          warWeariness: failedWeariness.warWeariness,
          battleReports: reportCommit.battleReports,
          pendingAssaultDraft: reportCommit.draft,
          events: events.slice(0, 50),
        })
      },

      togglePause: () => set((s) => ({ paused: !s.paused })),

      advanceTick: () => {
        const state = get()
        if (state.gameOver) return
        if (!canAdvanceMandateCycle(state.paused)) return
        const battleStore = useBattleStore.getState()
        if (battleStore.battle?.active || battleStore.orbital?.active) return

        const mods = getTechModifiers(state.research.researched)
        const imperialEdict = state.imperialEdict ?? DEFAULT_IMPERIAL_EDICT
        const cycleLedger = buildEconomyLedger(
          state.planets,
          mods,
          state.titheRate,
          imperialEdict,
          state.resources,
          null
        )
        const netProduction = cycleLedger.cycle.net
        const foundryInputRatio = cycleLedger.foundryInputRatio
        const foundryInputShortage = foundryInputRatio < 1
        let tickEvents = [...state.events]

        let creditsAfterPlanetCycle = state.resources.credits + netProduction.credits
        let treasuryLoan = state.treasuryLoan ?? null
        let treasuryLoanLockoutCycles = state.treasuryLoanLockoutCycles ?? 0
        let treasuryDefaultContentmentCycles = state.treasuryDefaultContentmentCycles ?? 0
        let loanLedgerCreditDrain = 0

        if (treasuryLoan) {
          const loanResult = processLoanCyclePayment(treasuryLoan, creditsAfterPlanetCycle)
          creditsAfterPlanetCycle = loanResult.creditsAfter
          loanLedgerCreditDrain = loanResult.ledgerCreditConsumption
          treasuryLoan = loanResult.loan
          if (loanResult.events.length > 0) {
            tickEvents = [
              ...loanResult.events.map((e) => createEvent(e.type, e.message)),
              ...tickEvents,
            ].slice(0, 50)
          }
          if (loanResult.defaulted) {
            treasuryLoanLockoutCycles = LOAN_LOCKOUT_CYCLES
            treasuryDefaultContentmentCycles = LOAN_DEFAULT_CONTENTMENT_CYCLES
          }
        }

        let resources = {
          minerals: Math.max(0, state.resources.minerals + netProduction.minerals),
          energy: Math.max(0, state.resources.energy + netProduction.energy),
          food: Math.max(0, state.resources.food + netProduction.food),
          credits: Math.max(0, creditsAfterPlanetCycle),
          alloys: Math.max(0, state.resources.alloys + netProduction.alloys),
        }

        const breadAndCircusesActive =
          imperialEdict === 'bread-and-circuses' && breadAndCircusesAffordable(resources.credits)

        if (imperialEdict === 'bread-and-circuses' && !breadAndCircusesActive) {
          tickEvents = [
            createEvent('warning', breadAndCircusesSkippedMessage()),
            ...tickEvents,
          ].slice(0, 50)
        } else if (breadAndCircusesActive) {
          resources = {
            ...resources,
            credits: Math.max(0, resources.credits - BREAD_AND_CIRCUSES_CYCLE_COST),
          }
        }

        if (foundryInputShortage && !state.foundryInputShortage) {
          tickEvents = [
            createEvent('warning', foundryInputShortageMessage(foundryInputRatio)),
            ...tickEvents,
          ].slice(0, 50)
        }

        const pacifiedThisCycle: string[] = []
        const greatWorksCompletedThisCycle: { name: string; workName: string }[] = []
        const revoltedThisCycle: string[] = []
        const insurrectionAlertsThisCycle: {
          name: string
          value: number
          alert: 'warning' | 'danger'
        }[] = []
        let warWeariness = resolveWarWeariness(state)
        let warWearinessQuietCycles = resolveWarWearinessQuietCycles(state)
        let wearinessEvents: GameState['events'] = []

        const contentmentCtx = {
          planets: state.planets,
          empireNetFood: netProduction.food,
          empireNetCredits: netProduction.credits - loanLedgerCreditDrain,
          mods,
          titheRate: state.titheRate,
          imperialEdict,
          breadAndCircusesActive,
          treasuryDefaultContentmentCycles,
          warWeariness,
          ...buildContentmentEnemyContext(state.planets),
        }
        const planets = state.planets.map((p) => {
          if (p.owner !== 'player') return p

          const minPop = getMinimumPopulation(p)
          const maxPop = getEffectiveMaxPopulation(p, mods)
          const growthMod = getPopulationGrowthModifier(p, netProduction.food >= 0)
          let population = p.population
          let occupationUnrest = p.occupationUnrest
          let designationRetooling = p.designationRetooling
          let greatWorkCyclesRemaining = p.greatWorkCyclesRemaining
          let greatWorkId = p.greatWorkId
          let defenseRating = p.defenseRating

          if (occupationUnrest != null && occupationUnrest > 0) {
            const before = occupationUnrest
            occupationUnrest = occupationUnrest - 1
            if (before > 0 && occupationUnrest === 0) {
              pacifiedThisCycle.push(p.name)
            }
          }

          if (designationRetooling != null && designationRetooling > 0) {
            designationRetooling = designationRetooling - 1
          }

          if (
            greatWorkId != null &&
            greatWorkCyclesRemaining != null &&
            greatWorkCyclesRemaining > 0
          ) {
            greatWorkCyclesRemaining = greatWorkCyclesRemaining - 1
            if (greatWorkCyclesRemaining === 0) {
              greatWorkCyclesRemaining = undefined
              const workName = GREAT_WORK_DEFINITIONS[greatWorkId as GreatWorkId]?.name ?? 'Great work'
              greatWorksCompletedThisCycle.push({ name: p.name, workName })
              defenseRating = calculatePlanetDefense(
                {
                  ...p,
                  greatWorkId,
                  greatWorkCyclesRemaining: undefined,
                },
                mods
              )
            }
          }

          if (growthMod > 0 && p.population < maxPop) {
            const growthChance = growthMod >= 1 ? 1 : growthMod >= 0.5 ? 0.5 : 0.25
            if (Math.random() < growthChance) {
              population = Math.min(maxPop, p.population + 1)
            }
          } else if (netProduction.food < 0 && p.population > minPop) {
            population = Math.max(minPop, p.population - 1)
          }

          const workingPlanet = {
            ...p,
            population,
            ...(occupationUnrest != null && occupationUnrest !== p.occupationUnrest
              ? { occupationUnrest: Math.max(0, occupationUnrest) }
              : {}),
            ...(designationRetooling != null && designationRetooling !== p.designationRetooling
              ? {
                  designationRetooling:
                    designationRetooling > 0 ? designationRetooling : undefined,
                }
              : {}),
            ...(greatWorkId !== p.greatWorkId ? { greatWorkId } : {}),
            ...(greatWorkCyclesRemaining !== p.greatWorkCyclesRemaining
              ? {
                  greatWorkCyclesRemaining:
                    greatWorkCyclesRemaining != null && greatWorkCyclesRemaining > 0
                      ? greatWorkCyclesRemaining
                      : undefined,
                }
              : {}),
            ...(defenseRating !== p.defenseRating ? { defenseRating } : {}),
          }
          const contentmentPatch = tickPlanetContentment(workingPlanet, {
            ...contentmentCtx,
            planets: state.planets,
          })

          const tickedPlanet = {
            ...workingPlanet,
            ...contentmentPatch,
          }
          const insurrectionTick = tickPlanetInsurrection(tickedPlanet, {
            imperialEdict: contentmentCtx.imperialEdict,
          })
          if (insurrectionTick.revolted) {
            revoltedThisCycle.push(p.name)
            const rebelWorld = revoltPlanet(tickedPlanet)
            return { ...rebelWorld, defenseRating: calculatePlanetDefense(rebelWorld, mods) }
          }
          if (insurrectionTick.alert) {
            insurrectionAlertsThisCycle.push({
              name: p.name,
              value: insurrectionTick.insurrection,
              alert: insurrectionTick.alert,
            })
          }
          if (insurrectionTick.insurrection === resolvePlanetInsurrection(tickedPlanet)) {
            return tickedPlanet
          }
          return { ...tickedPlanet, insurrection: insurrectionTick.insurrection }
        })

        let tickPlanets = planets
        let tickResources = resources
        let research = state.research
        let events = tickEvents

        if (pacifiedThisCycle.length > 0) {
          const pacifiedEvents = pacifiedThisCycle.map((name) =>
            createEvent('success', pacificationCompleteMessage(name))
          )
          events = [...pacifiedEvents, ...events].slice(0, 50)
        }

        if (greatWorksCompletedThisCycle.length > 0) {
          const workEvents = greatWorksCompletedThisCycle.map(({ name, workName }) =>
            createEvent('success', greatWorkCompleteMessage(name, workName))
          )
          events = [...workEvents, ...events].slice(0, 50)
        }

        if (insurrectionAlertsThisCycle.length > 0) {
          const alertEvents = insurrectionAlertsThisCycle.map(({ name, value, alert }) =>
            alert === 'danger'
              ? createEvent('danger', insurrectionDangerMessage(name, value))
              : createEvent('warning', insurrectionWarningMessage(name, value))
          )
          events = [...alertEvents, ...events].slice(0, 50)
        }

        if (revoltedThisCycle.length > 0) {
          const revoltEvents = revoltedThisCycle.map((name) =>
            createEvent('danger', planetRevoltMessage(name))
          )
          events = [...revoltEvents, ...events].slice(0, 50)
        }

        const pulse = runFactionPulse(
          state.tickCount + 1,
          tickPlanets,
          tickResources,
          state.frontier.wave
        )
        tickPlanets = pulse.planets
        tickResources = pulse.resources
        if (pulse.events.length > 0) {
          events = [...pulse.events, ...events].slice(0, 50)
        }

        const raids = tickBorderRaids(tickPlanets, tickResources, state.tickCount + 1)
        tickPlanets = raids.planets
        tickResources = raids.resources
        let battleReports = state.battleReports
        const raidReportByPlanet = new Map<string, string>()
        for (const resolution of raids.raidResolutions) {
          const report = buildBorderRaidReport({
            cycle: state.tickCount + 1,
            planetId: resolution.planetId,
            planetName: resolution.planetName,
            rivalShortName: resolution.rivalShortName,
            breached: resolution.breached,
            defenseGridLevel: resolution.defenseGridLevel,
            garrisonLevel: resolution.garrisonLevel,
          })
          battleReports = appendBattleReport(battleReports, report)
          raidReportByPlanet.set(resolution.planetId, report.id)
        }
        if (raids.events.length > 0 && raids.raidResolutions.length > 0) {
          const reportIdByPlanetName = new Map(
            raids.raidResolutions.map((resolution) => [
              resolution.planetName,
              raidReportByPlanet.get(resolution.planetId),
            ])
          )
          const taggedRaidEvents = raids.events.map((event) => {
            for (const [planetName, reportId] of reportIdByPlanetName) {
              if (reportId && event.message.includes(planetName)) {
                return { ...event, battleReportId: reportId }
              }
            }
            return event
          })
          events = [...taggedRaidEvents, ...events].slice(0, 50)
        } else if (raids.events.length > 0) {
          events = [...raids.events, ...events].slice(0, 50)
        }
        for (let breach = 0; breach < raids.breachedCount; breach++) {
          const raidWeariness = applyRaidBreachWeariness({
            warWeariness,
            warWearinessQuietCycles,
          })
          warWeariness = raidWeariness.warWeariness
          wearinessEvents = [...raidWeariness.events, ...wearinessEvents]
        }

        if (research.current) {
          const tech = TECHS[research.current as TechId]
          const rate = calculateResearchRate(getThroneNodeLevels(tickPlanets), mods)
          const progress = research.progress + rate

          if (tech && progress >= tech.cost) {
            const researched = [...research.researched, tech.id]
            const newMods = getTechModifiers(researched)
            research = { researched, current: null, progress: 0 }
            events = [
              createEvent('success', `Breakthrough: ${tech.name}. ${tech.effect}.`),
              ...events.slice(0, 49),
            ]
            if (newMods.defenseMult !== mods.defenseMult) {
              for (let i = 0; i < tickPlanets.length; i++) {
                if (tickPlanets[i].owner === 'player') {
                  tickPlanets[i] = {
                    ...tickPlanets[i],
                    defenseRating: calculatePlanetDefense(tickPlanets[i], newMods),
                  }
                }
              }
            }
          } else {
            research = { ...research, progress }
          }
        }

        const tradePriceIndices = driftTradePriceIndices(state.tradePriceIndices)
        const guildTick = tickMerchantGuild(
          state.merchantGuild,
          state.tickCount + 1,
          cycleLedger.cycle.production,
          tradePriceIndices
        )
        if (guildTick.events.length > 0) {
          events = [
            ...guildTick.events.map((e) => createEvent(e.type, e.message)),
            ...events,
          ].slice(0, 50)
        }
        const edictCooldownCycles = Math.max(0, (state.edictCooldownCycles ?? 0) - 1)
        treasuryLoanLockoutCycles = Math.max(0, treasuryLoanLockoutCycles - 1)
        treasuryDefaultContentmentCycles = Math.max(0, treasuryDefaultContentmentCycles - 1)

        const shipyardTick = tickShipyardBuild(state.shipyardBuild, state.fleet)
        const fleetAfterShipyard = shipyardTick.fleet
        if (shipyardTick.events.length > 0) {
          events = [...shipyardTick.events, ...events].slice(0, 50)
        }

        const wearinessDecay = tickWarWearinessDecay({
          warWeariness,
          warWearinessQuietCycles,
        })
        warWeariness = wearinessDecay.warWeariness
        warWearinessQuietCycles = wearinessDecay.warWearinessQuietCycles
        wearinessEvents = [...wearinessDecay.events, ...wearinessEvents]

        if (wearinessEvents.length > 0) {
          events = [...wearinessEvents, ...events].slice(0, 50)
        }

        const ledgerHistory = recordLedgerHistorySample(
          state.ledgerHistory ?? createEmptyLedgerHistory(),
          {
            resources: tickResources,
            planets: tickPlanets,
            warWeariness,
          }
        )

        set(
          chroniclePatch(state, {
            tickCount: state.tickCount + 1,
            resources: tickResources,
            planets: tickPlanets,
            fleet: fleetAfterShipyard,
            shipyardBuild: shipyardTick.build,
            research,
            events,
            tradePriceIndices,
            edictCooldownCycles,
            foundryInputShortage,
            treasuryLoan,
            treasuryLoanLockoutCycles,
            treasuryDefaultContentmentCycles,
            warWeariness,
            warWearinessQuietCycles,
            ledgerHistory,
            merchantGuild: guildTick.guild,
            battleReports,
          })
        )
      },

      resetGame: () =>
        set({
          ...createInitialState(),
          lastSavedAtMs: null,
          paused: false,
          pendingAssaultDraft: null,
          cachedAssaultForecast: null,
          tutorialSession: { ...EMPTY_TUTORIAL_SESSION },
        }),

      setEmpireName: (name) => set({ empireName: name }),

      setTitheRate: (rate) => set({ titheRate: rate }),

      setImperialEdict: (edict) => {
        const state = get()
        const current = state.imperialEdict ?? DEFAULT_IMPERIAL_EDICT
        if (edict === current) return
        const cost = enactEdictCreditCost(current, edict, state.edictCooldownCycles ?? 0)
        if (cost === null) {
          const remaining = state.edictCooldownCycles ?? 0
          if (remaining > 0) {
            set({
              events: [
                createEvent('warning', edictChangeBlockedMessage(remaining)),
                ...state.events.slice(0, 49),
              ],
            })
          }
          return
        }
        if (!canAffordEdictChange(current, edict, state.edictCooldownCycles ?? 0, state.resources.credits)) {
          set({
            events: [
              createEvent(
                'warning',
                `Cannot enact ${EDICT_LABELS[edict]}: treasury needs ${cost} sovereign-marks.`
              ),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }
        const resources =
          cost > 0
            ? subtractResources(state.resources, {
                minerals: 0,
                energy: 0,
                food: 0,
                credits: cost,
                alloys: 0,
              })
            : state.resources
        set({
          imperialEdict: edict,
          edictCooldownCycles: EDICT_CHANGE_COOLDOWN_CYCLES,
          resources,
          events: [
            createEvent('success', edictEnactedMessage(EDICT_LABELS[edict], cost)),
            ...state.events.slice(0, 49),
          ],
        })
      },

      takeTreasuryLoan: (principal) => {
        const state = get()
        if (!isTreasuryLoanPrincipal(principal)) return
        if (!canTakeTreasuryLoan(state.treasuryLoan, state.treasuryLoanLockoutCycles)) return
        const offer = computeLoanOffer(principal)
        const loan = createActiveLoan(offer)
        set({
          treasuryLoan: loan,
          resources: {
            ...state.resources,
            credits: state.resources.credits + principal,
          },
          events: [
            createEvent('success', takeLoanSuccessMessage(principal)),
            ...state.events.slice(0, 49),
          ],
        })
      },

      repayTreasuryLoanEarly: () => {
        const state = get()
        const loan = state.treasuryLoan
        if (!loan) return
        const balance = loan.remainingBalance
        if (state.resources.credits < balance) {
          set({
            events: [
              createEvent('warning', earlyRepayBlockedMessage(balance)),
              ...state.events.slice(0, 49),
            ],
          })
          return
        }
        set({
          treasuryLoan: null,
          resources: subtractResources(state.resources, {
            minerals: 0,
            energy: 0,
            food: 0,
            credits: balance,
            alloys: 0,
          }),
          events: [
            createEvent('success', earlyRepaySuccessMessage(balance)),
            ...state.events.slice(0, 49),
          ],
        })
      },

      setStrategicReserveFloor: (resource, floor) =>
        set((state) => {
          const next = normalizeStrategicReserveFloors(state.strategicReserveFloors)
          const clamped = Math.max(0, Math.floor(floor))
          if (!Number.isFinite(clamped)) return {}
          if (next[resource] === clamped) return {}
          next[resource] = clamped
          return { strategicReserveFloors: next }
        }),

      setFleetBattleDoctrine: (doctrine) => set({ fleetBattleDoctrine: doctrine }),

      refitAlloyPlating: () => {
        const state = get()
        if (!canRefitAlloyPlating(state.resources, state.fleetAlloyPlating)) return
        set({
          fleetAlloyPlating: true,
          resources: subtractResources(state.resources, getAlloyPlatingCost()),
          events: [
            createEvent('success', alloyPlatingRefitMessage()),
            ...state.events.slice(0, 49),
          ],
        })
      },

      buyOnExchange: (resource, batchSize) => {
        const state = get()
        const result = executeTradeBuy(state.resources, state.tradePriceIndices, resource, batchSize)
        if (!result) return
        set({
          resources: result.resources,
          tradePriceIndices: result.indices,
        })
      },

      sellOnExchange: (resource, batchSize) => {
        const state = get()
        const result = executeTradeSell(state.resources, state.tradePriceIndices, resource, batchSize)
        if (!result) return
        set({
          resources: result.resources,
          tradePriceIndices: result.indices,
        })
      },

      acceptGuildContract: (offerId) => {
        set((state) => {
          const guild = state.merchantGuild
          if (guild.active.length >= GUILD_MAX_ACTIVE) {
            return {
              events: [
                createEvent('warning', guildAcceptBlockedMessage('slots')),
                ...state.events.slice(0, 49),
              ],
            }
          }
          const offer = guild.offers.find((o) => o.id === offerId)
          if (!offer) {
            return {
              events: [
                createEvent('warning', guildOfferStaleMessage()),
                ...state.events.slice(0, 49),
              ],
            }
          }
          if (!canAcceptGuildOffer(guild, offerId, state.resources.credits)) {
            return {
              events: [
                createEvent('warning', guildAcceptBlockedMessage('deposit')),
                ...state.events.slice(0, 49),
              ],
            }
          }
          const nextGuild = acceptGuildOfferState(guild, offerId)
          if (!nextGuild) return {}
          return {
            merchantGuild: nextGuild,
            resources: {
              ...state.resources,
              credits: state.resources.credits - offer.depositCredits,
            },
            events: [
              createEvent('success', guildAcceptMessage(offer)),
              ...state.events.slice(0, 49),
            ],
          }
        })
      },

      deliverGuildContract: (contractId) => {
        set((state) => {
          const contract = state.merchantGuild.active.find((c) => c.id === contractId)
          if (!contract) return {}
          if (!canDeliverGuildContract(contract, state.resources)) {
            return {
              events: [
                createEvent(
                  'warning',
                  guildDeliverBlockedMessage(contract, state.resources)
                ),
                ...state.events.slice(0, 49),
              ],
            }
          }
          return {
            merchantGuild: removeActiveGuildContract(state.merchantGuild, contractId),
            resources: deliverGuildContractResources(contract, state.resources),
            events: [
              createEvent('success', guildDeliverMessage(contract)),
              ...state.events.slice(0, 49),
            ],
          }
        })
      },

      dismissMandateGuide: () =>
        set((s) => ({ mandateGuide: { ...s.mandateGuide, dismissed: true } })),

      reopenMandateGuide: () =>
        set((s) => ({ mandateGuide: { ...s.mandateGuide, dismissed: false } })),

      dismissVictoryBanner: () => set({ victoryBannerDismissed: true }),

      advanceTutorial: () =>
        set((s) => ({
          tutorial: {
            ...s.tutorial,
            stepIndex: Math.min(s.tutorial.stepIndex + 1, TUTORIAL_STEPS.length - 1),
          },
        })),

      retreatTutorial: () =>
        set((s) => ({
          tutorial: {
            ...s.tutorial,
            stepIndex: Math.max(0, s.tutorial.stepIndex - 1),
          },
        })),

      completeTutorial: () =>
        set((s) => ({
          tutorial: {
            ...s.tutorial,
            completed: true,
            stepIndex: TUTORIAL_STEPS.length - 1,
          },
          tutorialSession: { ...EMPTY_TUTORIAL_SESSION },
        })),

      skipTutorial: () =>
        set((s) => ({
          tutorial: { ...s.tutorial, completed: true },
          tutorialSession: { ...EMPTY_TUTORIAL_SESSION },
        })),

      reopenTutorial: () =>
        set({
          tutorial: { completed: false, stepIndex: 0 },
          tutorialSession: { ...EMPTY_TUTORIAL_SESSION },
        }),

      markTutorialStockpileViewed: () =>
        set((s) =>
          s.tutorialSession.stockpileViewed
            ? s
            : { tutorialSession: { ...s.tutorialSession, stockpileViewed: true } }
        ),

      markTutorialLedgerOpened: () =>
        set((s) =>
          s.tutorialSession.ledgerOpened
            ? s
            : { tutorialSession: { ...s.tutorialSession, ledgerOpened: true } }
        ),

      dismissCombatBriefing: (id) =>
        set((s) => ({
          combatTutorial: { ...s.combatTutorial, [id]: true },
        })),

      resetCombatBriefings: () =>
        set({
          combatTutorial: { ...DEFAULT_COMBAT_TUTORIAL },
        }),

      exportMandateSave: () => {
        downloadMandateSave(buildMandateSaveFile(get()))
        set({ lastSavedAtMs: Date.now() })
      },

      importMandateSave: (rawJson) => {
        const parsed = parseMandateSaveJson(rawJson)
        if (!parsed.ok) {
          set({
            events: [
              createEvent('warning', `Import failed: ${parsed.error}`),
              ...get().events.slice(0, 49),
            ],
          })
          return false
        }

        try {
          const merged = mergePersistedSave(parsed.file.state, get())
          useBattleStore.setState({ battle: null, orbital: null, isDragging: false })
          set({
            ...merged,
            events: [importSuccessEvent(merged.empireName), ...merged.events].slice(0, 50),
          })
          return true
        } catch {
          set({
            events: [
              createEvent('warning', 'Import failed: Save file could not be applied.'),
              ...get().events.slice(0, 49),
            ],
          })
          return false
        }
      },
    }),
    {
      name: SAVE_STORAGE_KEY,
      storage: lazyMandatePersistStorage,
      partialize: (state) => extractPersistedState(state),
      merge: (persisted, current) =>
        ({
          ...current,
          ...mergePersistedSave(persisted as Partial<GameState> | null, current),
        }) as GameStore,
    }
  )
)

let previousPersistedSnapshot = extractPersistedState(useGameStore.getState())

useGameStore.subscribe((state) => {
  const nextSnapshot = extractPersistedState(state)
  if (JSON.stringify(nextSnapshot) === JSON.stringify(previousPersistedSnapshot)) {
    return
  }
  previousPersistedSnapshot = nextSnapshot
  useGameStore.setState({ lastSavedAtMs: Date.now() })
})

export function useTechModifiers() {
  const researched = useGameStore((s) => s.research.researched)
  return getTechModifiers(researched)
}

export function useEconomyCycleSnapshot() {
  const planets = useGameStore((s) => s.planets)
  const researched = useGameStore((s) => s.research.researched)
  const titheRate = useGameStore((s) => s.titheRate)
  const imperialEdict = useGameStore((s) => s.imperialEdict)
  const resources = useGameStore((s) => s.resources)
  const treasuryLoan = useGameStore((s) => s.treasuryLoan)
  return useMemo(
    () =>
      getEconomyCycleSnapshot(
        planets,
        researched,
        titheRate,
        imperialEdict,
        resources,
        treasuryLoan
      ),
    [planets, researched, titheRate, imperialEdict, resources, treasuryLoan]
  )
}

export function useProductionRates() {
  return useEconomyCycleSnapshot().net
}

export function useFoundryInputRatio() {
  return useEconomyCycleSnapshot().foundryInputRatio
}

export function useFleetPower() {
  const fleet = useGameStore((s) => s.fleet)
  const mods = useTechModifiers()
  return getFleetPower(fleet, mods)
}

export function useResearchRate() {
  const planets = useGameStore((s) => s.planets)
  const mods = useTechModifiers()
  return calculateResearchRate(getThroneNodeLevels(planets), mods)
}

export function useSelectedPlanet() {
  const planets = useGameStore((s) => s.planets)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  return planets.find((p) => p.id === selectedPlanetId)
}
