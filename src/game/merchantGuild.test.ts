import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultTradePriceIndices } from './tradeExchange'
import { buildEconomyLedger } from './economyLedger'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { DEFAULT_TITHE_RATE } from './tithe'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings, makeResources } from './testFixtures'
import {
  GUILD_MAX_ACTIVE,
  GUILD_MAX_OFFERS,
  GUILD_REFRESH_CYCLES,
  acceptGuildOfferState,
  canAcceptGuildOffer,
  canDeliverGuildContract,
  computeGuildDeposit,
  deliverGuildContractResources,
  generateGuildOffers,
  guildRefreshSeed,
  tickMerchantGuild,
  validateMerchantGuild,
} from './merchantGuild'
import {
  buildMandateSaveFile,
  mergePersistedSave,
  migrateMandateSaveFile,
  parseMandateSaveJson,
  SAVE_FILE_VERSION,
  validateSave,
} from './saveFile'
import { buildV7MidGameFixture, buildV8MidGameFixture } from './saveFixtures'
import { createDefaultMerchantGuild } from './merchantGuild'
import { createInitialState } from './initialState'

describe('merchantGuild generation', () => {
  const indices = createDefaultTradePriceIndices()
  const planets = [
    playerPlanetWithBuildings([
      { type: 'extractionHub', level: 3 },
      { type: 'hydroponics', level: 2 },
    ]),
  ]
  const ledger = buildEconomyLedger(
    planets,
    getTechModifiers([]),
    DEFAULT_TITHE_RATE,
    DEFAULT_IMPERIAL_EDICT,
    makeResources(),
    null
  )

  it('scales quantity from empire production', () => {
    const offers = generateGuildOffers(2, ledger.cycle.production, indices)
    expect(offers.length).toBeGreaterThan(0)
    for (const offer of offers) {
      const rate = ledger.cycle.production[offer.resource]
      expect(rate).toBeGreaterThan(0)
      expect(offer.quantity).toBeGreaterThanOrEqual(25)
      expect(offer.quantity % 25).toBe(0)
      expect(offer.depositCredits).toBe(
        computeGuildDeposit(offer.resource, offer.quantity, indices)
      )
    }
  })

  it('is deterministic for the same refresh index', () => {
    const a = generateGuildOffers(4, ledger.cycle.production, indices)
    const b = generateGuildOffers(4, ledger.cycle.production, indices)
    expect(a).toEqual(b)
  })

  it('does not call Math.random during generation', () => {
    const spy = vi.spyOn(Math, 'random')
    generateGuildOffers(1, ledger.cycle.production, indices)
    expect(spy).not.toHaveBeenCalled()
    spy.mockRestore()
  })

  it('uses an isolated refresh seed stream', () => {
    expect(guildRefreshSeed(0)).not.toBe(guildRefreshSeed(1))
  })

  it('emits no offers when the empire produces none of a tradable resource', () => {
    const zeroProduction = { minerals: 0, energy: 0, food: 0, alloys: 0, credits: 0 }
    const offers = generateGuildOffers(3, zeroProduction, indices)
    expect(offers).toEqual([])
  })

  it('handles very large production without overflow or NaN', () => {
    const hugeProduction = {
      minerals: 5_000_000,
      energy: 4_000_000,
      food: 3_000_000,
      alloys: 2_000_000,
      credits: 0,
    }
    const offers = generateGuildOffers(9, hugeProduction, indices)
    expect(offers.length).toBeGreaterThan(0)
    for (const offer of offers) {
      expect(Number.isFinite(offer.quantity)).toBe(true)
      expect(Number.isFinite(offer.depositCredits)).toBe(true)
      expect(Number.isFinite(offer.rewardAmount)).toBe(true)
      expect(offer.quantity).toBeGreaterThan(0)
    }
  })
})

describe('merchantGuild contracts', () => {
  const indices = createDefaultTradePriceIndices()

  it('accepts deposits and tracks active charters', () => {
    const offer = {
      id: 'guild-test-0',
      resource: 'minerals' as const,
      quantity: 100,
      deadlineCycles: 6,
      rewardKind: 'credits' as const,
      rewardAmount: 250,
      depositCredits: 16,
    }
    const guild = {
      offers: [offer],
      active: [],
      cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
    }
    expect(canAcceptGuildOffer(guild, offer.id, 20)).toBe(true)
    const next = acceptGuildOfferState(guild, offer.id)
    expect(next?.active).toHaveLength(1)
    expect(next?.active[0].cyclesRemaining).toBe(6)
    expect(next?.offers).toHaveLength(0)
  })

  it('delivers cargo and pays premium reward', () => {
    const contract = {
      id: 'guild-active-1',
      resource: 'food' as const,
      quantity: 50,
      deadlineCycles: 5,
      rewardKind: 'credits' as const,
      rewardAmount: 130,
      depositCredits: 8,
      cyclesRemaining: 3,
    }
    const resources = makeResources({ food: 80, credits: 40 })
    const after = deliverGuildContractResources(contract, resources)
    expect(after.food).toBe(30)
    expect(after.credits).toBe(170)
  })

  it('expires active contracts without touching stockpiles', () => {
    const guild = {
      offers: [],
      active: [
        {
          id: 'expiring',
          resource: 'minerals' as const,
          quantity: 75,
          deadlineCycles: 2,
          rewardKind: 'credits' as const,
          rewardAmount: 200,
          depositCredits: 10,
          cyclesRemaining: 1,
        },
      ],
      cyclesUntilRefresh: 2,
    }
    const production = makeResources({ minerals: 10, energy: 5, food: 5, alloys: 1 })
    const ticked = tickMerchantGuild(guild, 10, production, indices)
    expect(ticked.guild.active).toHaveLength(0)
    expect(ticked.events).toHaveLength(1)
    expect(ticked.events[0].message).toMatch(/lapsed/i)
  })

  it('refreshes offers on schedule only', () => {
    const guild = {
      offers: [],
      active: [],
      cyclesUntilRefresh: 1,
    }
    const production = makeResources({ minerals: 12, energy: 8, food: 6, alloys: 2 })
    const ticked = tickMerchantGuild(guild, GUILD_REFRESH_CYCLES, production, indices)
    expect(ticked.guild.offers.length).toBeGreaterThan(0)
    expect(ticked.guild.cyclesUntilRefresh).toBe(GUILD_REFRESH_CYCLES)
  })

  it('rejects acceptance without enough credits for the deposit', () => {
    const guild = {
      offers: [
        {
          id: 'deposit-test',
          resource: 'minerals' as const,
          quantity: 50,
          deadlineCycles: 5,
          rewardKind: 'credits' as const,
          rewardAmount: 100,
          depositCredits: 25,
        },
      ],
      active: [],
      cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
    }
    expect(canAcceptGuildOffer(guild, 'deposit-test', 24)).toBe(false)
    expect(canAcceptGuildOffer(guild, 'deposit-test', 25)).toBe(true)
  })

  it('rejects when the maximum active charters are already held', () => {
    const offer = {
      id: 'extra',
      resource: 'minerals' as const,
      quantity: 40,
      deadlineCycles: 4,
      rewardKind: 'credits' as const,
      rewardAmount: 80,
      depositCredits: 5,
    }
    const guild = {
      offers: [offer],
      active: Array.from({ length: GUILD_MAX_ACTIVE }, (_, index) => ({
        id: `active-${index}`,
        resource: 'food' as const,
        quantity: 30,
        deadlineCycles: 4,
        rewardKind: 'credits' as const,
        rewardAmount: 70,
        depositCredits: 5,
        cyclesRemaining: 2,
      })),
      cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
    }
    expect(canAcceptGuildOffer(guild, offer.id, 100)).toBe(false)
  })

  it('allows delivery with exact stockpile and blocks one unit short', () => {
    const contract = {
      id: 'deliver-test',
      resource: 'minerals' as const,
      quantity: 100,
      deadlineCycles: 4,
      rewardKind: 'credits' as const,
      rewardAmount: 200,
      depositCredits: 10,
      cyclesRemaining: 2,
    }
    expect(canDeliverGuildContract(contract, makeResources({ minerals: 99 }))).toBe(false)
    expect(canDeliverGuildContract(contract, makeResources({ minerals: 100 }))).toBe(true)
  })

  it('keeps an active charter through the final countdown cycle and lapses on the next tick', () => {
    const contract = {
      id: 'deadline-edge',
      resource: 'minerals' as const,
      quantity: 50,
      deadlineCycles: 4,
      rewardKind: 'credits' as const,
      rewardAmount: 100,
      depositCredits: 8,
      cyclesRemaining: 1,
    }
    const guild = { offers: [], active: [contract], cyclesUntilRefresh: 3 }
    const production = makeResources({ minerals: 10, energy: 5, food: 5, alloys: 1 })
    const lapsed = tickMerchantGuild(guild, 1, production, indices)
    expect(lapsed.guild.active).toHaveLength(0)
    expect(lapsed.events[0].message).toMatch(/lapsed/i)

    const onFinalCycle = tickMerchantGuild(
      { ...guild, active: [{ ...contract, cyclesRemaining: 2 }] },
      2,
      production,
      indices
    )
    expect(onFinalCycle.guild.active).toHaveLength(1)
    expect(onFinalCycle.guild.active[0].cyclesRemaining).toBe(1)
  })
})

describe('merchantGuild save migration', () => {
  it('migrates older saves to empty guild state', () => {
    const v7 = buildV7MidGameFixture()
    const file = migrateMandateSaveFile({
      ...v7,
      version: 8,
      state: {
        ...v7.state,
        strategicReserveFloors: createInitialState().strategicReserveFloors,
      },
    })
    expect(file.version).toBe(SAVE_FILE_VERSION)
    expect(file.state.merchantGuild).toEqual(createDefaultMerchantGuild())
  })

  it('merge fills missing guild from current mandate', () => {
    const current = createInitialState()
    const merged = mergePersistedSave({}, current)
    expect(merged.merchantGuild.offers.length).toBe(current.merchantGuild.offers.length)
  })

  it('round-trips an in-progress charter through export and import', () => {
    const state = createInitialState()
    state.merchantGuild = {
      offers: [],
      active: [
        {
          id: 'mid-contract',
          resource: 'food',
          quantity: 60,
          deadlineCycles: 7,
          rewardKind: 'credits',
          rewardAmount: 140,
          depositCredits: 12,
          cyclesRemaining: 4,
        },
      ],
      cyclesUntilRefresh: 2,
    }
    const parsed = parseMandateSaveJson(JSON.stringify(buildMandateSaveFile(state)))
    expect(parsed.ok).toBe(true)
    if (!parsed.ok) return
    const merged = mergePersistedSave(parsed.file.state, createInitialState())
    expect(merged.merchantGuild.active).toEqual(state.merchantGuild.active)
    expect(merged.merchantGuild.cyclesUntilRefresh).toBe(2)
  })

  it('imports version 8 saves with default guild state', () => {
    const v8 = buildV8MidGameFixture()
    expect(v8.state.merchantGuild).toBeUndefined()
    const migrated = migrateMandateSaveFile(v8)
    expect(migrated.version).toBe(SAVE_FILE_VERSION)
    expect(migrated.state.merchantGuild).toEqual(createDefaultMerchantGuild())
  })
})

describe('merchantGuild validation', () => {
  const validOffer = {
    id: 'ok-offer',
    resource: 'minerals',
    quantity: 50,
    deadlineCycles: 6,
    rewardKind: 'credits',
    rewardAmount: 100,
    depositCredits: 8,
  }

  it('accepts well-formed guild state', () => {
    expect(
      validateMerchantGuild({
        offers: [validOffer],
        active: [{ ...validOffer, id: 'ok-active', cyclesRemaining: 3 }],
        cyclesUntilRefresh: 4,
      })
    ).toBe(true)
  })

  it('rejects malformed guild payloads for save import', () => {
    const file = buildMandateSaveFile(createInitialState())
    const broken = {
      ...file,
      state: {
        ...file.state,
        merchantGuild: {
          offers: [{ ...validOffer, quantity: 12.5 }],
          active: [],
          cyclesUntilRefresh: 3,
        },
      },
    }
    const result = validateSave(broken)
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toMatch(/merchant guild/i)
  })

  it('rejects too many offers or active charters', () => {
    const offers = Array.from({ length: GUILD_MAX_OFFERS + 1 }, (_, index) => ({
      ...validOffer,
      id: `offer-${index}`,
    }))
    expect(
      validateMerchantGuild({
        offers,
        active: [],
        cyclesUntilRefresh: 3,
      })
    ).toBe(false)
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})