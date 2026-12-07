import { describe, expect, it } from 'vitest'
import { DEFAULT_CONTENTMENT } from './contentment'
import { DEFAULT_FLEET_BATTLE_DOCTRINE } from './doctrine'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { DEFAULT_TITHE_RATE } from './tithe'
import { createDefaultTradePriceIndices } from './tradeExchange'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import { DEFAULT_WORLD_DESIGNATION } from './worldDesignation'
import { migratePlanetsBorderRaids } from './borderRaids'
import { computeLoanOffer, createActiveLoan } from './treasuryLoans'
import { makeEnemySibling, makeFleet, makeResources, playerPlanetWithBuildings } from './testFixtures'
import type { PersistedGameState } from './saveFile'
import { createInitialState } from './initialState'
import { DEFAULT_STRATEGIC_RESERVE_FLOORS } from './strategicReserves'
import { buildV7MidGameFixture } from './saveFixtures'
import {
  SAVE_FILE_FORMAT,
  SAVE_FILE_VERSION,
  buildMandateSaveFile,
  extractPersistedState,
  mergePersistedSave,
  migrateMandateSaveFile,
  MAX_MANDATE_SAVE_IMPORT_BYTES,
  parseMandateSaveJson,
  validateSave,
} from './saveFile'

describe('mandate save export/import', () => {
  it('round-trips persisted state through JSON export', () => {
    const initial = createInitialState()
    initial.tickCount = 42
    initial.resources.credits = 99
    initial.empireName = 'Test Ascendancy'

    const file = buildMandateSaveFile(initial)
    expect(file.format).toBe(SAVE_FILE_FORMAT)
    expect(file.version).toBe(SAVE_FILE_VERSION)

    const parsed = parseMandateSaveJson(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    expect(merged.tickCount).toBe(42)
    expect(merged.resources.credits).toBe(99)
    expect(merged.empireName).toBe('Test Ascendancy')
    expect(merged.planets.length).toBeGreaterThan(0)
    expect(merged.selectedSystemId).toBe(initial.selectedSystemId)
  })

  it('defaults missing tithe rate when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 7 } as never, createInitialState())
    expect(merged.titheRate).toBe(DEFAULT_TITHE_RATE)
  })

  it('defaults missing imperial edict when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 7 } as never, createInitialState())
    expect(merged.imperialEdict).toBe(DEFAULT_IMPERIAL_EDICT)
    expect(merged.edictCooldownCycles).toBe(0)
  })

  it('defaults missing fleet battle doctrine when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 9 } as never, createInitialState())
    expect(merged.fleetBattleDoctrine).toBe(DEFAULT_FLEET_BATTLE_DOCTRINE)
  })

  it('defaults missing fleet battle XP when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 11 } as never, createInitialState())
    expect(merged.fleetBattleXp).toBe(0)
  })

  it('defaults missing void forge queue when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 2 } as never, createInitialState())
    expect(merged.shipyardBuild).toEqual({
      current: null,
      queue: [],
      pendingStart: null,
    })
  })

  it('defaults missing trade price indices when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 3 } as never, createInitialState())
    expect(merged.tradePriceIndices).toEqual(createDefaultTradePriceIndices())
  })

  it('defaults missing war weariness when loading older saves', () => {
    const merged = mergePersistedSave({ tickCount: 3 } as never, createInitialState())
    expect(merged.warWeariness).toBe(0)
    expect(merged.warWearinessQuietCycles).toBe(0)
  })

  it('defaults missing planet buildings when loading sparse saves', () => {
    const merged = mergePersistedSave(
      {
        planets: [{ id: 'lost-colony', name: 'Lost Colony', owner: 'player' }],
      } as never,
      createInitialState()
    )
    const restored = merged.planets.find((p) => p.id === 'lost-colony')
    expect(restored?.buildings).toEqual([])
    expect(restored?.type).toBe('terran')
  })

  it('fills missing planet contentment when loading older saves', () => {
    const home = createInitialState().planets.find((p) => p.id === 'terra-prime')
    if (!home) throw new Error('missing home')
    const legacy = {
      planets: [{ ...home, contentment: undefined }],
    }
    const merged = mergePersistedSave(legacy as never, createInitialState())
    const restored = merged.planets.find((p) => p.id === 'terra-prime')
    expect(restored?.contentment).toBe(DEFAULT_CONTENTMENT)
  })

  it('extractPersistedState captures the fields needed to restore a mandate', () => {
    const state = createInitialState()
    const persisted = extractPersistedState(state)
    expect(persisted.tickCount).toBe(state.tickCount)
    expect(persisted.planets).toEqual(state.planets)
    expect(persisted.fleet).toEqual(state.fleet)
    expect(persisted.research).toEqual(state.research)
    expect(persisted.titheRate).toBe(state.titheRate)
    expect(persisted.imperialEdict).toBe(state.imperialEdict)
    expect(persisted.edictCooldownCycles).toBe(state.edictCooldownCycles)
    expect(persisted.tradePriceIndices).toEqual(state.tradePriceIndices)
  })

  it('rejects malformed save JSON', () => {
    const result = parseMandateSaveJson('{not json')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/JSON/i)
  })

  it('rejects oversize import payloads', () => {
    const huge = ' '.repeat(MAX_MANDATE_SAVE_IMPORT_BYTES + 1)
    const result = parseMandateSaveJson(huge)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/too large/i)
  })

  it('rejects truncated JSON exports', () => {
    const file = buildMandateSaveFile(createInitialState())
    const truncated = `${JSON.stringify(file).slice(0, 40)}`
    const result = parseMandateSaveJson(truncated)
    expect(result.ok).toBe(false)
  })

  it('round-trips full economy mandate fields through JSON', () => {
    const home = playerPlanetWithBuildings(
      [
        { type: 'extractionHub', level: 2 },
        { type: 'solarArray', level: 1 },
      ],
      {
        id: 'terra-prime',
        name: 'Helios Prime',
        contentment: 41,
        worldDesignation: 'forge',
        designationRetooling: 1,
        greatWorkId: 'hydroponic-arcology',
        greatWorkCyclesRemaining: 3,
        insurrection: 0,
        garrison: 0,
        defenseGrid: 0,
        systemId: FOUNDING_SYSTEM_ID,
      }
    )
    const colony = playerPlanetWithBuildings([], {
      id: 'ash-bastion',
      name: 'Ash Bastion',
      contentment: 22,
      worldDesignation: 'trade',
      greatWorkId: 'orbital-foundry',
      occupationUnrest: 2,
      insurrection: 64,
      garrison: 2,
      defenseGrid: 0,
      systemId: FOUNDING_SYSTEM_ID,
    })

    const state = {
      ...createInitialState(),
      empireName: 'Stress Ascendancy',
      tickCount: 317,
      titheRate: 'crushing' as const,
      imperialEdict: 'martial-law' as const,
      edictCooldownCycles: 4,
      fleetBattleDoctrine: 'defensive' as const,
      tradePriceIndices: { minerals: 1.42, energy: 0.61, food: 1.97, alloys: 1.3 },
      resources: { minerals: 880, energy: 420, food: 190, credits: 1330, alloys: 0 },
      planets: [home, colony, makeEnemySibling('void-rival')],
      selectedPlanetId: 'terra-prime',
    }

    const before = extractPersistedState(state)
    const file = buildMandateSaveFile(state)
    const parsed = parseMandateSaveJson(JSON.stringify(file))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    const after = extractPersistedState(merged)

    const fields: (keyof PersistedGameState)[] = [
      'empireName',
      'tickCount',
      'titheRate',
      'imperialEdict',
      'edictCooldownCycles',
      'fleetBattleDoctrine',
      'tradePriceIndices',
      'resources',
      'selectedPlanetId',
    ]
    for (const field of fields) {
      expect(after[field]).toEqual(before[field])
    }

    const sortedBefore = [...before.planets].sort((a, b) => a.id.localeCompare(b.id))
    const sortedAfter = [...after.planets].sort((a, b) => a.id.localeCompare(b.id))
    expect(sortedAfter).toEqual(sortedBefore)
  })

  it('loads legacy saves without economy fields using neutral defaults', () => {
    const home = createInitialState().planets.find((p) => p.id === 'terra-prime')
    if (!home) throw new Error('missing home')
    const legacyPlanet = {
      id: home.id,
      name: home.name,
      type: home.type,
      owner: home.owner,
      population: home.population,
      maxPopulation: home.maxPopulation,
      buildings: home.buildings,
      defenseRating: home.defenseRating,
    }
    const legacy = {
      tickCount: 12,
      resources: { minerals: 5, energy: 5, food: 5, credits: 5 },
      fleet: { scout: 1, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
      planets: [legacyPlanet, makeEnemySibling('legacy-rival')],
    }

    const merged = mergePersistedSave(legacy as never, createInitialState())
    expect(merged.titheRate).toBe(DEFAULT_TITHE_RATE)
    expect(merged.imperialEdict).toBe(DEFAULT_IMPERIAL_EDICT)
    expect(merged.edictCooldownCycles).toBe(0)
    expect(merged.fleetBattleDoctrine).toBe(DEFAULT_FLEET_BATTLE_DOCTRINE)
    expect(merged.tradePriceIndices).toEqual(createDefaultTradePriceIndices())

    const restored = merged.planets.find((p) => p.id === 'terra-prime')
    expect(restored?.contentment).toBe(DEFAULT_CONTENTMENT)
    expect(restored?.worldDesignation).toBe(DEFAULT_WORLD_DESIGNATION)
    expect(restored?.designationRetooling).toBeUndefined()
    expect(restored?.greatWorkId).toBeUndefined()
    expect(restored?.greatWorkCyclesRemaining).toBeUndefined()
    expect(restored?.insurrection).toBe(0)
    expect(restored?.garrison).toBe(0)
    expect(restored?.defenseGrid).toBe(0)
    expect(restored?.raidCooldownCycles).toBeUndefined()
    expect(restored?.raidIncoming).toBeUndefined()
    const rival = merged.planets.find((p) => p.id === 'legacy-rival')
    expect(rival?.insurrection).toBeUndefined()
  })

  it('round-trips defense grid and raid metadata', () => {
    const border = playerPlanetWithBuildings([], {
      id: 'save-border',
      systemId: FOUNDING_SYSTEM_ID,
      defenseGrid: 2,
      raidCooldownCycles: 6,
      lastRaidTick: 42,
    })
    const state = {
      ...createInitialState(),
      planets: [border, makeEnemySibling('save-enemy')],
    }
    const merged = mergePersistedSave(extractPersistedState(state), createInitialState())
    const restored = merged.planets.find((p) => p.id === 'save-border')
    expect(restored?.defenseGrid).toBe(2)
    expect(restored?.raidCooldownCycles).toBe(6)
    expect(restored?.lastRaidTick).toBe(42)
  })
})

describe('alloy industry saves', () => {
  it('starts new mandates with no alloys, no plating and no shortage', () => {
    const initial = createInitialState()
    expect(initial.resources.alloys).toBe(0)
    expect(initial.fleetAlloyPlating).toBe(false)
    expect(initial.foundryInputShortage).toBe(false)
    expect(initial.tradePriceIndices.alloys).toBe(1)
  })

  it('round-trips alloys, foundries, plating and the alloy price index', () => {
    const forge = playerPlanetWithBuildings(
      [
        { type: 'alloyFoundry', level: 3 },
        { type: 'extractionHub', level: 2 },
      ],
      { id: 'terra-prime', name: 'Helios Prime', worldDesignation: 'forge' }
    )
    const state = {
      ...createInitialState(),
      resources: { minerals: 12, energy: 34, food: 56, credits: 78, alloys: 91.5 },
      tradePriceIndices: { minerals: 1, energy: 1, food: 1, alloys: 1.44 },
      fleetAlloyPlating: true,
      foundryInputShortage: true,
      planets: [forge, makeEnemySibling('void-rival')],
    }

    const parsed = parseMandateSaveJson(JSON.stringify(buildMandateSaveFile(state)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const merged = mergePersistedSave(parsed.file.state, createInitialState())

    expect(merged.resources).toEqual(state.resources)
    expect(merged.tradePriceIndices).toEqual(state.tradePriceIndices)
    expect(merged.fleetAlloyPlating).toBe(true)
    expect(merged.foundryInputShortage).toBe(true)
    expect(merged.planets.find((p) => p.id === 'terra-prime')?.buildings).toEqual(forge.buildings)
  })

  it('loads legacy saves with 0 alloys and every other total unchanged', () => {
    const home = createInitialState().planets.find((p) => p.id === 'terra-prime')
    if (!home) throw new Error('missing home')
    const legacyResources = { minerals: 321, energy: 54.5, food: 76, credits: 1200 }
    const legacy = {
      tickCount: 88,
      resources: legacyResources,
      fleet: { scout: 3, frigate: 1, destroyer: 0, carrier: 0, battleship: 0 },
      fleetBattleXp: 4,
      tradePriceIndices: { minerals: 1.3, energy: 0.8, food: 1.1 },
      planets: [home, makeEnemySibling('legacy-rival')],
    }

    const validated = validateSave(JSON.parse(JSON.stringify(legacy)))
    expect(validated.ok).toBe(true)
    if (!validated.ok) return
    const merged = mergePersistedSave(validated.file.state, createInitialState())

    expect(merged.resources).toEqual({ ...legacyResources, alloys: 0 })
    expect(merged.tradePriceIndices).toEqual({ minerals: 1.3, energy: 0.8, food: 1.1, alloys: 1 })
    expect(merged.fleetAlloyPlating).toBe(false)
    expect(merged.foundryInputShortage).toBe(false)
    expect(merged.tickCount).toBe(88)
    expect(merged.fleet).toEqual({ ...legacy.fleet, battleship: 0 })
    expect(merged.fleetBattleXp).toBe(4)
    expect(merged.planets.find((p) => p.id === 'terra-prime')?.buildings).toEqual(home.buildings)
  })

  it('rejects malformed alloy industry flags', () => {
    const file = buildMandateSaveFile(createInitialState())
    const broken = { ...file, state: { ...file.state, fleetAlloyPlating: 'yes' } }
    const result = validateSave(broken)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/alloy/i)
  })
})

describe('new systems mid-game save', () => {
  it('round-trips loans, garrisons, insurrection, alloys, and battleships', () => {
    const home = playerPlanetWithBuildings(
      [
        { type: 'alloyFoundry', level: 2 },
        { type: 'shipyard', level: 5 },
        { type: 'commandCenter', level: 1 },
      ],
      {
        id: 'terra-prime',
        name: 'Helios Prime',
        contentment: 55,
        insurrection: 12,
        garrison: 1,
        worldDesignation: 'forge',
        systemId: FOUNDING_SYSTEM_ID,
      }
    )
    const colony = playerPlanetWithBuildings(
      [{ type: 'alloyFoundry', level: 1 }],
      {
        id: 'ash-bastion',
        name: 'Ash Bastion',
        contentment: 18,
        insurrection: 71,
        garrison: 2,
        occupationUnrest: 3,
        worldDesignation: 'agri',
        systemId: FOUNDING_SYSTEM_ID,
      }
    )
    const activeLoan = createActiveLoan(computeLoanOffer(500))

    const state = {
      ...createInitialState(),
      empireName: 'Hardening Ascendancy',
      tickCount: 188,
      resources: makeResources({
        minerals: 420,
        energy: 310,
        food: 220,
        credits: 95,
        alloys: 48.5,
      }),
      fleet: makeFleet({ scout: 1, frigate: 2, destroyer: 1, carrier: 1, battleship: 2 }),
      fleetAlloyPlating: true,
      foundryInputShortage: true,
      treasuryLoan: activeLoan,
      treasuryLoanLockoutCycles: 0,
      treasuryDefaultContentmentCycles: 0,
      planets: migratePlanetsBorderRaids([home, colony, makeEnemySibling('void-rival')]),
      selectedPlanetId: 'terra-prime',
    }

    const before = extractPersistedState(state)
    const parsed = parseMandateSaveJson(JSON.stringify(buildMandateSaveFile(state)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return

    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    const after = extractPersistedState(merged)

    expect(after).toEqual(before)
  })
})

describe('validateSave', () => {
  it('accepts a valid exported save envelope', () => {
    const file = buildMandateSaveFile(createInitialState())
    const result = validateSave(file)
    expect(result.ok).toBe(true)
  })

  it('rejects non-object roots', () => {
    expect(validateSave(null).ok).toBe(false)
    expect(validateSave('nope').ok).toBe(false)
    expect(validateSave([]).ok).toBe(false)
  })

  it('rejects wrong resource types', () => {
    const file = buildMandateSaveFile(createInitialState())
    const broken = {
      ...file,
      state: {
        ...file.state,
        resources: { minerals: 'lots', energy: 1, food: 1, credits: 1 },
      },
    }
    const result = validateSave(broken)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/resource/i)
  })

  it('rejects missing required state fields', () => {
    const result = validateSave({
      format: SAVE_FILE_FORMAT,
      version: SAVE_FILE_VERSION,
      exportedAt: new Date().toISOString(),
      state: { tickCount: 1 },
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/world data|resource|fleet|missing mandate state/i)
  })

  it('accepts version 1 saves with valid state', () => {
    const file = buildMandateSaveFile(createInitialState())
    const result = validateSave({ ...file, version: 1 })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.file.version).toBe(1)
  })

  it('rejects unsupported save versions', () => {
    const file = buildMandateSaveFile(createInitialState())
    const result = validateSave({ ...file, version: 99 })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/unsupported save version/i)
  })

  it('accepts older-style sparse mandate state', () => {
    const result = validateSave({
      format: SAVE_FILE_FORMAT,
      version: 1,
      exportedAt: '2025-01-01T00:00:00.000Z',
      state: {
        resources: { minerals: 10, energy: 5 },
        fleet: { scout: 1, frigate: 0 },
        planets: [
          {
            id: 'terra-prime',
            name: 'Terra Prime',
            owner: 'player',
          },
        ],
      },
    })
    expect(result.ok).toBe(true)
  })

  it('migrates version 7 saves to current version with reserve floors and guild state', () => {
    const v7 = buildV7MidGameFixture()
    expect(v7.version).toBe(7)
    expect(v7.state.strategicReserveFloors).toBeUndefined()

    const migrated = migrateMandateSaveFile(v7)
    expect(migrated.version).toBe(SAVE_FILE_VERSION)
    expect(migrated.state.strategicReserveFloors).toEqual(DEFAULT_STRATEGIC_RESERVE_FLOORS)
    expect(migrated.state.merchantGuild).toBeDefined()

    const parsed = parseMandateSaveJson(JSON.stringify(v7))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    expect(parsed.file.version).toBe(SAVE_FILE_VERSION)
    expect(parsed.file.state.strategicReserveFloors).toEqual(DEFAULT_STRATEGIC_RESERVE_FLOORS)
    expect(parsed.file.state.merchantGuild).toBeDefined()
  })
})
