import { describe, expect, it } from 'vitest'
import {
  buildEmpireResourceFlows,
  resourceFlowCategoryNet,
} from './empireResourceFlows'
import { LEDGER_RESOURCES } from './economyLedger'
import { calculateResourceCycleDeltas } from './engine'
import { getTechModifiers } from './research'
import {
  buildLateGameBenchmarkPlanets,
  makeResources,
  playerPlanetWithBuildings,
} from './testFixtures'
import { buildLateGameBenchmarkState, buildLateGameDeterminismState } from './lateGameBenchmark'

function expectFlowsMatchCycle(
  planets: Parameters<typeof buildEmpireResourceFlows>[0]['planets'],
  options: Omit<Parameters<typeof buildEmpireResourceFlows>[0], 'planets'> = {}
) {
  const flows = buildEmpireResourceFlows({ planets, ...options })
  const cycle = calculateResourceCycleDeltas(
    planets,
    options.mods,
    options.titheRate,
    options.imperialEdict,
    options.stockpile,
    options.treasuryLoan
  )

  for (const resource of LEDGER_RESOURCES) {
    const snapshot = flows.byResource[resource]
    expect(snapshot.totalInflow).toBeCloseTo(cycle.production[resource], 6)
    expect(snapshot.totalOutflow).toBeCloseTo(cycle.consumption[resource], 6)
    expect(snapshot.net).toBeCloseTo(cycle.net[resource], 6)
    expect(resourceFlowCategoryNet(snapshot)).toBeCloseTo(cycle.net[resource], 4)
    expect(flows.cycle.net[resource]).toBeCloseTo(cycle.net[resource], 6)
  }
}

describe('buildEmpireResourceFlows', () => {
  it('matches per-cycle deltas on a starter mandate', () => {
    const home = playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 1 },
        { type: 'solarArray', level: 1 },
        { type: 'hydroponics', level: 1 },
      ],
      { id: 'terra-prime', name: 'Helios Prime', contentment: 68 }
    )
    expectFlowsMatchCycle([home])
  })

  it('matches with garrisons, foundries, tithe, and edict pressure', () => {
    const worlds = [
      playerPlanetWithBuildings(
        [
          { type: 'extractionHub', level: 2 },
          { type: 'alloyFoundry', level: 1 },
        ],
        { id: 'forge-mix', worldDesignation: 'forge', garrison: 2, defenseGrid: 1 }
      ),
      playerPlanetWithBuildings([], {
        id: 'feeder',
        population: 9000,
        type: 'desert',
        worldDesignation: 'agri',
      }),
    ]
    const mods = getTechModifiers(['deepStrata', 'vitaeGenomics'])
    expectFlowsMatchCycle(worlds, {
      mods,
      titheRate: 'heavy',
      imperialEdict: 'war-economy',
      stockpile: makeResources({ minerals: 80, energy: 60, food: 40, credits: 300, alloys: 1 }),
    })
  })

  it('matches late-game benchmark state including loan overhead', () => {
    const state = buildLateGameBenchmarkState()
    expectFlowsMatchCycle(state.planets, {
      mods: getTechModifiers(state.research.researched),
      titheRate: state.titheRate,
      imperialEdict: state.imperialEdict,
      stockpile: state.resources,
      treasuryLoan: state.treasuryLoan,
      contentmentOptions: {
        warWeariness: state.warWeariness,
        treasuryDefaultContentmentCycles: state.treasuryDefaultContentmentCycles,
      },
    })
  })

  it('matches late-game determinism fixture economy snapshot', () => {
    const state = buildLateGameDeterminismState()
    const flows = buildEmpireResourceFlows({
      planets: state.planets,
      mods: getTechModifiers(state.research.researched),
      titheRate: state.titheRate,
      imperialEdict: state.imperialEdict,
      stockpile: state.resources,
      treasuryLoan: state.treasuryLoan,
      contentmentOptions: {
        warWeariness: state.warWeariness,
        treasuryDefaultContentmentCycles: state.treasuryDefaultContentmentCycles,
      },
    })
    const cycle = calculateResourceCycleDeltas(
      state.planets,
      getTechModifiers(state.research.researched),
      state.titheRate,
      state.imperialEdict,
      state.resources,
      state.treasuryLoan
    )
    for (const resource of LEDGER_RESOURCES) {
      expect(flows.byResource[resource].net).toBeCloseTo(cycle.net[resource], 5)
    }
    expect(flows.byResource.minerals.topWorlds.length).toBeGreaterThan(0)
  })

  it('lists top contributing worlds and biggest sink when food runs a deficit', () => {
    const planets = buildLateGameBenchmarkPlanets(6)
    const stockpile = makeResources({ minerals: 10, energy: 8, food: 2, credits: 40, alloys: 0 })
    const flows = buildEmpireResourceFlows({ planets, stockpile })
    const food = flows.byResource.food
    if (food.inDeficit) {
      expect(food.biggestSink).not.toBeNull()
      expect(food.topWorlds.length).toBeGreaterThan(0)
      expect(food.topWorlds.length).toBeLessThanOrEqual(3)
    } else {
      expect(food.net).toBeGreaterThanOrEqual(0)
    }
  })
})