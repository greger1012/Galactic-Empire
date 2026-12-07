import { describe, expect, it } from 'vitest'
import { TITHE_ORDER, type TitheRate } from './tithe'
import { EDICT_ORDER, type ImperialEdict } from './edicts'
import { createInitialState } from './initialState'
import {
  buildMandateSaveFile,
  extractPersistedState,
  mergePersistedSave,
  parseMandateSaveJson,
  type PersistedGameState,
} from './saveFile'
import { SeededRng } from './seededRandom'
import {
  makeEnemySibling,
  makeFleet,
  makeMinimalGameState,
  makeResources,
  playerPlanetWithBuildings,
} from './testFixtures'
import type { FleetBattleDoctrine } from './doctrine'
import { WORLD_DESIGNATION_ORDER } from './worldDesignation'

const SAMPLE_COUNT = 48

function pick<T>(rng: SeededRng, items: readonly T[]): T {
  const index = Math.floor(rng.next() * items.length)
  return items[Math.min(index, items.length - 1)]
}

function buildSeededMidGameState(seed: number) {
  const rng = new SeededRng(seed)
  const home = playerPlanetWithBuildings(
    [
      { type: 'extractionHub', level: 1 + Math.floor(rng.next() * 3) },
      { type: 'alloyFoundry', level: Math.floor(rng.next() * 2) },
    ],
    {
      id: 'terra-prime',
      name: `Throne ${seed}`,
      contentment: Math.floor(rng.next() * 100),
      insurrection: Math.floor(rng.next() * 80),
      garrison: Math.floor(rng.next() * 3),
      worldDesignation: pick(
        rng,
        WORLD_DESIGNATION_ORDER.filter((id) => id !== 'unassigned')
      ),
    }
  )

  const titheRate = pick(rng, TITHE_ORDER) as TitheRate
  const imperialEdict = pick(rng, EDICT_ORDER) as ImperialEdict
  const fleetBattleDoctrine = pick(rng, ['balanced', 'aggressive', 'defensive'] as const) as FleetBattleDoctrine

  return makeMinimalGameState({
    empireName: `Seeded Ascendancy ${seed}`,
    tickCount: 10 + Math.floor(rng.next() * 400),
    titheRate,
    imperialEdict,
    fleetBattleDoctrine,
    fleetBattleXp: Math.floor(rng.next() * 12),
    fleetAlloyPlating: rng.next() > 0.5,
    foundryInputShortage: rng.next() > 0.7,
    warWeariness: Math.floor(rng.next() * 40),
    warWearinessQuietCycles: Math.floor(rng.next() * 10),
    resources: makeResources({
      minerals: Math.floor(50 + rng.next() * 2000),
      energy: Math.floor(50 + rng.next() * 2000),
      food: Math.floor(50 + rng.next() * 2000),
      credits: Math.floor(50 + rng.next() * 3000),
      alloys: Math.round(rng.next() * 120 * 10) / 10,
    }),
    fleet: makeFleet({
      scout: Math.floor(rng.next() * 4),
      frigate: Math.floor(rng.next() * 3),
      destroyer: Math.floor(rng.next() * 2),
      carrier: Math.floor(rng.next() * 2),
      battleship: Math.floor(rng.next() * 2),
    }),
    planets: [home, makeEnemySibling(`seed-rival-${seed}`)],
    selectedPlanetId: 'terra-prime',
  })
}

describe('mandate save round-trip property', () => {
  for (let index = 0; index < SAMPLE_COUNT; index++) {
    const seed = 10_000 + index * 7919
    it(`seed ${seed} export/import matches persisted state`, () => {
      const state = buildSeededMidGameState(seed)
      const before = extractPersistedState(state)
      const file = buildMandateSaveFile(state)
      const parsed = parseMandateSaveJson(JSON.stringify(file))
      expect(parsed.ok).toBe(true)
      if (!parsed.ok) return

      const merged = mergePersistedSave(parsed.file.state, createInitialState())
      const after = extractPersistedState(merged)

      const keys = Object.keys(before) as (keyof PersistedGameState)[]
      for (const key of keys) {
        expect(after[key]).toEqual(before[key])
      }
    })
  }
})