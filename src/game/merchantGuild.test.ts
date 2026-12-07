import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultTradePriceIndices } from './tradeExchange'
import { buildEconomyLedger } from './economyLedger'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import { DEFAULT_TITHE_RATE } from './tithe'
import { getTechModifiers } from './research'
import { playerPlanetWithBuildings, makeResources } from './testFixtures'
import {
  GUILD_REFRESH_CYCLES,
  acceptGuildOfferState,
  canAcceptGuildOffer,
  computeGuildDeposit,
  deliverGuildContractResources,
  generateGuildOffers,
  guildRefreshSeed,
  tickMerchantGuild,
} from './merchantGuild'
import {
  mergePersistedSave,
  migrateMandateSaveFile,
  SAVE_FILE_VERSION,
} from './saveFile'
import { buildV7MidGameFixture } from './saveFixtures'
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
})

afterEach(() => {
  vi.restoreAllMocks()
})