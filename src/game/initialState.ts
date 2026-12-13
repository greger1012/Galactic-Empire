import { ENEMY_PLANETS, createEnemyPlanet, getPlanetMaxPopulation } from './constants'
import { DEFAULT_CHRONICLE_STATE } from './chronicleMandates'
import { DEFAULT_FRONTIER } from './frontierGeneration'
import { DEFAULT_MANDATE_GUIDE } from './mandateGuide'
import { DEFAULT_COMBAT_TUTORIAL } from './combatTutorial'
import { DEFAULT_TUTORIAL } from './tutorial'
import { LORE, OPENING_CHRONICLE } from './lore'
import { PLANET_LORE_NAMES } from './names'
import { INITIAL_HOME_CONTENTMENT } from './contentment'
import { DEFAULT_FLEET_BATTLE_DOCTRINE } from './doctrine'
import { DEFAULT_FLEET_BATTLE_XP } from './veterancy'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { DEFAULT_TITHE_RATE } from './tithe'
import { buildEconomyLedger } from './economyLedger'
import { getTechModifiers } from './research'
import { initialMerchantGuildForProduction } from './merchantGuild'
import { createDefaultTradePriceIndices } from './tradeExchange'
import { FOUNDING_SYSTEM_ID, createInitialStarSystems } from './starSystems'
import { createEmptyLedgerHistory } from './ledgerHistory'
import { createEmptyBattleReports } from './battleReports'
import { DEFAULT_SHIPYARD_BUILD } from './shipyardQueue'
import { DEFAULT_STRATEGIC_RESERVE_FLOORS } from './strategicReserves'
import type { GameState } from './types'

export function createInitialState(): GameState {
  const homePlanet = {
    id: 'terra-prime',
    name: PLANET_LORE_NAMES['terra-prime'].name,
    type: 'terran' as const,
    owner: 'player' as const,
    systemId: FOUNDING_SYSTEM_ID,
    population: 1000,
    maxPopulation: getPlanetMaxPopulation('terran', 5000),
    buildings: [
      { type: 'extractionHub' as const, level: 1 },
      { type: 'solarArray' as const, level: 1 },
      { type: 'hydroponics' as const, level: 1 },
    ],
    defenseRating: 15,
    contentment: INITIAL_HOME_CONTENTMENT,
  }

  const enemyPlanets = ENEMY_PLANETS.map((template) =>
    createEnemyPlanet({ ...template, systemId: FOUNDING_SYSTEM_ID })
  )

  const planets = [homePlanet, ...enemyPlanets]
  const resources = {
    minerals: 100,
    energy: 50,
    food: 30,
    credits: 10,
    alloys: 0,
  }
  const tradePriceIndices = createDefaultTradePriceIndices()
  const openingLedger = buildEconomyLedger(
    planets,
    getTechModifiers([]),
    DEFAULT_TITHE_RATE,
    DEFAULT_IMPERIAL_EDICT,
    resources,
    null
  )

  return {
    empireName: LORE.empireDefaultName,
    fleetBattleDoctrine: DEFAULT_FLEET_BATTLE_DOCTRINE,
    fleetBattleXp: DEFAULT_FLEET_BATTLE_XP,
    fleetAlloyPlating: false,
    foundryInputShortage: false,
    titheRate: DEFAULT_TITHE_RATE,
    imperialEdict: DEFAULT_IMPERIAL_EDICT,
    edictCooldownCycles: 0,
    treasuryLoan: null,
    treasuryLoanLockoutCycles: 0,
    treasuryDefaultContentmentCycles: 0,
    warWeariness: 0,
    warWearinessQuietCycles: 0,
    tradePriceIndices,
    tickCount: 0,
    ledgerHistory: createEmptyLedgerHistory(),
    resources,
    planets,
    fleet: {
      scout: 2,
      frigate: 0,
      destroyer: 0,
      carrier: 0,
      battleship: 0,
    },
    shipyardBuild: { ...DEFAULT_SHIPYARD_BUILD },
    selectedPlanetId: 'terra-prime',
    events: [
      {
        id: 'evt-0',
        timestamp: Date.now(),
        type: 'info',
        message: OPENING_CHRONICLE,
      },
    ],
    research: {
      researched: [],
      current: null,
      progress: 0,
    },
    mandateGuide: { ...DEFAULT_MANDATE_GUIDE },
    tutorial: { ...DEFAULT_TUTORIAL },
    combatTutorial: { ...DEFAULT_COMBAT_TUTORIAL },
    chronicle: {
      completed: [...DEFAULT_CHRONICLE_STATE.completed],
      frontierCompleted: [...DEFAULT_CHRONICLE_STATE.frontierCompleted],
      bossesDefeated: DEFAULT_CHRONICLE_STATE.bossesDefeated,
    },
    victoryKind: null,
    gameWon: false,
    gameOver: false,
    frontier: { ...DEFAULT_FRONTIER },
    starSystems: createInitialStarSystems(),
    selectedSystemId: FOUNDING_SYSTEM_ID,
    stellarMapView: 'galaxy',
    victoryBannerDismissed: false,
    strategicReserveFloors: { ...DEFAULT_STRATEGIC_RESERVE_FLOORS },
    merchantGuild: initialMerchantGuildForProduction(
      openingLedger.cycle.production,
      tradePriceIndices
    ),
    battleReports: createEmptyBattleReports(),
  }
}
