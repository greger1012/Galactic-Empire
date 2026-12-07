import { createInitialState } from './initialState'
import { computeLoanOffer, createActiveLoan } from './treasuryLoans'
import { DEFAULT_FLEET_BATTLE_DOCTRINE } from './doctrine'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { DEFAULT_TITHE_RATE } from './tithe'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import { createEmptyLedgerHistory, recordLedgerHistorySample } from './ledgerHistory'
import { getShipCost } from './engine'
import { getTechModifiers } from './research'
import {
  makeEnemySibling,
  makeFleet,
  makeResources,
  playerPlanetWithBuildings,
} from './testFixtures'
import { createDefaultMerchantGuild } from './merchantGuild'
import { DEFAULT_STRATEGIC_RESERVE_FLOORS } from './strategicReserves'
import type { MandateSaveFile, PersistedGameState } from './saveFile'
import { SAVE_FILE_FORMAT } from './saveFile'
import type { Planet } from './types'

export type HistoricSaveKind = 'minimal' | 'mid'

function baseEnvelope(version: number, state: PersistedGameState): MandateSaveFile {
  return {
    format: SAVE_FILE_FORMAT,
    version,
    exportedAt: '2025-06-01T12:00:00.000Z',
    state,
  }
}

function legacyHomePlanet(): Planet {
  const home = createInitialState().planets.find((p) => p.id === 'terra-prime')
  if (!home) throw new Error('missing home')
  return home
}

function sparsePlanet(home: Planet) {
  return {
    id: home.id,
    name: home.name,
    owner: home.owner,
  }
}

function legacyV2Planet(home: Planet) {
  return {
    id: home.id,
    name: home.name,
    type: home.type,
    owner: home.owner,
    population: home.population,
    maxPopulation: home.maxPopulation,
    buildings: home.buildings,
    defenseRating: home.defenseRating,
  }
}

function midV2State(): PersistedGameState {
  const home = playerPlanetWithBuildings(
    [
      { type: 'alloyFoundry', level: 2 },
      { type: 'extractionHub', level: 2 },
      { type: 'shipyard', level: 3 },
    ],
    {
      id: 'terra-prime',
      name: 'Helios Prime',
      contentment: 44,
      worldDesignation: 'forge',
      greatWorkId: 'hydroponic-arcology',
      greatWorkCyclesRemaining: 2,
      insurrection: 18,
      garrison: 1,
      systemId: FOUNDING_SYSTEM_ID,
    }
  )
  const colony = playerPlanetWithBuildings([{ type: 'hydroponics', level: 2 }], {
    id: 'ash-bastion',
    name: 'Ash Bastion',
    contentment: 26,
    worldDesignation: 'agri',
    occupationUnrest: 1,
    insurrection: 55,
    systemId: FOUNDING_SYSTEM_ID,
  })

  const initial = createInitialState()
  return {
    empireName: 'Archive Ascendancy',
    fleetBattleDoctrine: 'aggressive',
    fleetBattleXp: 6,
    fleetAlloyPlating: true,
    foundryInputShortage: false,
    titheRate: 'heavy',
    imperialEdict: DEFAULT_IMPERIAL_EDICT,
    edictCooldownCycles: 2,
    treasuryLoan: null,
    treasuryLoanLockoutCycles: 0,
    treasuryDefaultContentmentCycles: 0,
    warWeariness: 0,
    warWearinessQuietCycles: 0,
    tradePriceIndices: { minerals: 1.2, energy: 0.9, food: 1.1, alloys: 1.15 },
    tickCount: 142,
    ledgerHistory: createEmptyLedgerHistory(),
    resources: makeResources({ minerals: 640, energy: 410, food: 280, credits: 890, alloys: 22 }),
    planets: [home, colony, makeEnemySibling('void-rival')],
    fleet: makeFleet({ scout: 2, frigate: 1, destroyer: 1, carrier: 0, battleship: 1 }),
    shipyardBuild: initial.shipyardBuild,
    selectedPlanetId: 'terra-prime',
    events: initial.events.slice(0, 3),
    research: initial.research,
    mandateGuide: initial.mandateGuide,
    tutorial: { completed: true, stepIndex: 0 },
    combatTutorial: initial.combatTutorial,
    chronicle: initial.chronicle,
    victoryKind: null,
    gameWon: false,
    gameOver: false,
    frontier: initial.frontier,
    starSystems: initial.starSystems,
    selectedSystemId: FOUNDING_SYSTEM_ID,
    stellarMapView: 'galaxy',
    victoryBannerDismissed: false,
    strategicReserveFloors: initial.strategicReserveFloors,
  }
}

/** Historic save envelopes v1–v7 using shapes from migration code and version bumps. */
export function buildHistoricSaveFixture(version: number, kind: HistoricSaveKind): MandateSaveFile {
  if (version < 1 || version > 7) {
    throw new Error(`fixture version must be 1–7, got ${version}`)
  }

  const home = legacyHomePlanet()
  const enemy = makeEnemySibling(`historic-enemy-v${version}`)

  if (version === 1) {
    if (kind === 'minimal') {
      return baseEnvelope(1, {
        resources: { minerals: 10, energy: 5, food: 5, credits: 20 },
        fleet: { scout: 1, frigate: 0 },
        planets: [sparsePlanet(home), enemy],
      } as PersistedGameState)
    }
    return baseEnvelope(1, {
      empireName: 'Throne Remnant',
      tickCount: 24,
      resources: makeResources({ minerals: 80, energy: 60, food: 40, credits: 120 }),
      fleet: makeFleet({ scout: 2, frigate: 1, destroyer: 0, carrier: 0, battleship: 0 }),
      planets: [legacyV2Planet(home), enemy],
      selectedPlanetId: 'terra-prime',
    } as PersistedGameState)
  }

  const v2Mid = midV2State()

  if (version === 2) {
    if (kind === 'minimal') {
      return baseEnvelope(2, {
        tickCount: 12,
        resources: { minerals: 5, energy: 5, food: 5, credits: 5 },
        fleet: { scout: 1, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
        planets: [legacyV2Planet(home), enemy],
      } as PersistedGameState)
    }
    const {
      treasuryLoan: _t,
      warWeariness: _w,
      warWearinessQuietCycles: _wq,
      ledgerHistory: _lh,
      shipyardBuild: _sb,
      ...v2Only
    } = v2Mid
    void _t
    void _w
    void _wq
    void _lh
    void _sb
    return baseEnvelope(2, v2Only as PersistedGameState)
  }

  if (version === 3) {
    const loan = createActiveLoan(computeLoanOffer(500))
    if (kind === 'minimal') {
      const base = midV2State()
      const { shipyardBuild: _s, ...rest } = base
      void _s
      return baseEnvelope(3, {
        ...rest,
        treasuryLoan: null,
        treasuryLoanLockoutCycles: 0,
        treasuryDefaultContentmentCycles: 0,
      } as PersistedGameState)
    }
    const { shipyardBuild: _s, warWeariness: _w, warWearinessQuietCycles: _q, ledgerHistory: _l, ...rest } =
      v2Mid
    void _s
    void _w
    void _q
    void _l
    return baseEnvelope(3, {
      ...rest,
      treasuryLoan: loan,
      treasuryLoanLockoutCycles: 0,
      treasuryDefaultContentmentCycles: 0,
    } as PersistedGameState)
  }

  if (version === 4) {
    const base = midV2State()
    const border = playerPlanetWithBuildings([], {
      id: 'border-hold',
      name: 'Border Hold',
      contentment: 30,
      defenseGrid: 2,
      raidCooldownCycles: 4,
      lastRaidTick: 90,
      systemId: FOUNDING_SYSTEM_ID,
    })
    const planets = base.planets.map((p) =>
      p.id === 'terra-prime' ? { ...p, defenseGrid: 1 } : p
    )
    planets.push(border)
    const { shipyardBuild: _s, warWeariness: _w, warWearinessQuietCycles: _q, ledgerHistory: _l, ...rest } =
      base
    void _s
    void _w
    void _q
    void _l
    if (kind === 'minimal') {
      return baseEnvelope(4, {
        ...rest,
        planets: [legacyV2Planet(home), enemy],
        treasuryLoan: null,
        treasuryLoanLockoutCycles: 0,
        treasuryDefaultContentmentCycles: 0,
      } as PersistedGameState)
    }
    return baseEnvelope(4, {
      ...rest,
      planets,
      treasuryLoan: createActiveLoan(computeLoanOffer(200)),
      treasuryLoanLockoutCycles: 0,
      treasuryDefaultContentmentCycles: 0,
    } as PersistedGameState)
  }

  if (version === 5) {
    const scoutCost = getShipCost('scout', getTechModifiers([]))
    const base = midV2State()
    const { warWeariness: _w, warWearinessQuietCycles: _q, ledgerHistory: _l, ...rest } = base
    void _w
    void _q
    void _l
    const shipyardBuild = {
      current: {
        shipType: 'scout' as const,
        paidCost: scoutCost,
        cyclesRemaining: 1,
        totalCycles: 1,
      },
      queue: [],
      pendingStart: null,
    }
    if (kind === 'minimal') {
      return baseEnvelope(5, {
        ...rest,
        treasuryLoan: null,
        treasuryLoanLockoutCycles: 0,
        treasuryDefaultContentmentCycles: 0,
      } as PersistedGameState)
    }
    return baseEnvelope(5, {
      ...rest,
      shipyardBuild,
      treasuryLoan: createActiveLoan(computeLoanOffer(500)),
    } as unknown as PersistedGameState)
  }

  if (version === 6) {
    const base = midV2State()
    const { ledgerHistory: _l, strategicReserveFloors: _sr, ...rest } = base
    void _l
    void _sr
    if (kind === 'minimal') {
      return baseEnvelope(6, {
        ...rest,
        warWeariness: 0,
        warWearinessQuietCycles: 0,
      } as PersistedGameState)
    }
    return baseEnvelope(6, {
      ...rest,
      warWeariness: 28,
      warWearinessQuietCycles: 6,
      treasuryLoan: createActiveLoan(computeLoanOffer(1000)),
      shipyardBuild: {
        current: null,
        queue: [],
        pendingStart: null,
      },
    } as unknown as PersistedGameState)
  }

  // version 7 — ledger history; strategic reserves added in v8
  const baseV6Mid = midV2State()
  const { strategicReserveFloors: _sr, ...baseV6WithoutReserves } = baseV6Mid
  void _sr
  if (kind === 'minimal') {
    const { ledgerHistory: _l, ...restV7 } = baseV6WithoutReserves
    void _l
    return baseEnvelope(7, {
      ...restV7,
      warWeariness: 0,
      warWearinessQuietCycles: 0,
    } as PersistedGameState)
  }
  return buildV7MidGameFixture()
}

/** Version 7 mid-game with ledger samples — last envelope before strategic reserves. */
export function buildV7MidGameFixture(): MandateSaveFile {
  let history = createEmptyLedgerHistory()
  history = recordLedgerHistorySample(history, {
    resources: makeResources({ food: 42 }),
    planets: createInitialState().planets,
    warWeariness: 3,
  })
  const { strategicReserveFloors: _sr, ...state } = midV2State()
  void _sr
  return baseEnvelope(7, {
    ...state,
    ledgerHistory: history,
    fleetBattleDoctrine: DEFAULT_FLEET_BATTLE_DOCTRINE,
    titheRate: DEFAULT_TITHE_RATE,
  })
}

/** Version 8 mid-game with ledger samples — last envelope before merchant guild. */
export function buildV8MidGameFixture(): MandateSaveFile {
  const v7 = buildV7MidGameFixture()
  return {
    ...v7,
    version: 8,
    state: {
      ...v7.state,
      strategicReserveFloors: { ...DEFAULT_STRATEGIC_RESERVE_FLOORS },
    },
  }
}

/** Version 9 mid-game — merchant guild envelope. */
export function buildV9MidGameFixture(): MandateSaveFile {
  const v8 = buildV8MidGameFixture()
  return {
    ...v8,
    version: 9,
    state: {
      ...v8.state,
      merchantGuild: createDefaultMerchantGuild(),
    },
  }
}

/** Version 10 mid-game — current full envelope. */
export function buildV10MidGameFixture(): MandateSaveFile {
  const v9 = buildV9MidGameFixture()
  return {
    ...v9,
    version: 10,
    state: {
      ...v9.state,
      battleReports: [],
    },
  }
}