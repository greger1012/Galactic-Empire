import type { ProductionRates, Resources } from './types'
import {
  TRADABLE_RESOURCES,
  type TradableResource,
  type TradePriceIndices,
  getSellUnitPrice,
} from './tradeExchange'
import { SeededRng } from './seededRandom'
import { LORE } from './lore'

export const GUILD_MAX_OFFERS = 3
export const GUILD_MAX_ACTIVE = 2
export const GUILD_REFRESH_CYCLES = 5
export const GUILD_DEPOSIT_FRACTION = 0.08
export const GUILD_REWARD_PREMIUM = 1.22
export const GUILD_MIN_DEADLINE_CYCLES = 4
export const GUILD_MAX_DEADLINE_CYCLES = 14
export const GUILD_QUANTITY_CYCLES_MIN = 2.5
export const GUILD_QUANTITY_CYCLES_MAX = 5.5

export type GuildRewardKind = 'credits' | 'resource'

export interface GuildContractOffer {
  id: string
  resource: TradableResource
  quantity: number
  /** Mandate cycles to fulfill after acceptance. */
  deadlineCycles: number
  rewardKind: GuildRewardKind
  rewardResource?: TradableResource
  rewardAmount: number
  depositCredits: number
}

export interface GuildActiveContract extends GuildContractOffer {
  cyclesRemaining: number
}

export interface MerchantGuildState {
  offers: GuildContractOffer[]
  active: GuildActiveContract[]
  cyclesUntilRefresh: number
}

export interface MerchantGuildTickResult {
  guild: MerchantGuildState
  events: Array<{ type: 'info' | 'success' | 'warning' | 'danger'; message: string }>
}

const GUILD_STREAM_SALT = 0x4d474c44

export function createDefaultMerchantGuild(): MerchantGuildState {
  return {
    offers: [],
    active: [],
    cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
  }
}

export function guildRefreshSeed(refreshIndex: number): number {
  return ((refreshIndex >>> 0) * 0x9e3779b9 + GUILD_STREAM_SALT) >>> 0 || 1
}

function roundQuantity(raw: number): number {
  return Math.max(25, Math.round(raw / 25) * 25)
}

export function deliveryExchangeValue(
  resource: TradableResource,
  quantity: number,
  indices: TradePriceIndices
): number {
  return Math.floor(getSellUnitPrice(resource, indices) * quantity)
}

export function computeGuildDeposit(
  resource: TradableResource,
  quantity: number,
  indices: TradePriceIndices
): number {
  const value = deliveryExchangeValue(resource, quantity, indices)
  return Math.max(5, Math.ceil(value * GUILD_DEPOSIT_FRACTION))
}

export function computeGuildCreditReward(
  resource: TradableResource,
  quantity: number,
  indices: TradePriceIndices
): number {
  const value = deliveryExchangeValue(resource, quantity, indices)
  return Math.max(10, Math.ceil(value * GUILD_REWARD_PREMIUM))
}

export function computeGuildResourceReward(
  deliveryResource: TradableResource,
  quantity: number,
  rewardResource: TradableResource,
  indices: TradePriceIndices
): number {
  const value = deliveryExchangeValue(deliveryResource, quantity, indices)
  const targetValue = value * GUILD_REWARD_PREMIUM
  const unit = getSellUnitPrice(rewardResource, indices)
  return Math.max(25, Math.round(targetValue / unit / 25) * 25)
}

export function producibleTradableResources(production: ProductionRates): TradableResource[] {
  return TRADABLE_RESOURCES.filter((resource) => (production[resource] ?? 0) > 0)
}

export function generateGuildOffers(
  refreshIndex: number,
  production: ProductionRates,
  indices: TradePriceIndices
): GuildContractOffer[] {
  const eligible = producibleTradableResources(production)
  if (eligible.length === 0) return []

  const rng = new SeededRng(guildRefreshSeed(refreshIndex))
  const offerCount = Math.min(GUILD_MAX_OFFERS, eligible.length)
  const picked = new Set<TradableResource>()
  const offers: GuildContractOffer[] = []

  for (let slot = 0; slot < offerCount; slot++) {
    let resource = eligible[Math.floor(rng.next() * eligible.length)]
    let guard = 0
    while (picked.has(resource) && guard < 24) {
      resource = eligible[Math.floor(rng.next() * eligible.length)]
      guard++
    }
    if (picked.has(resource) && eligible.length > picked.size) {
      const remaining = eligible.filter((r) => !picked.has(r))
      resource = remaining[Math.floor(rng.next() * remaining.length)]
    }
    if (picked.has(resource)) continue
    picked.add(resource)

    const rate = Math.max(1, production[resource] ?? 1)
    const cyclesWorth =
      GUILD_QUANTITY_CYCLES_MIN +
      rng.next() * (GUILD_QUANTITY_CYCLES_MAX - GUILD_QUANTITY_CYCLES_MIN)
    const quantity = roundQuantity(rate * cyclesWorth)
    const cyclesNeeded = Math.ceil(quantity / rate)
    const deadlineCycles = Math.min(
      GUILD_MAX_DEADLINE_CYCLES,
      Math.max(GUILD_MIN_DEADLINE_CYCLES, cyclesNeeded + 2)
    )

    const creditReward = computeGuildCreditReward(resource, quantity, indices)
    const useResourceReward = rng.next() < 0.35 && eligible.length > 1
    let rewardKind: GuildRewardKind = 'credits'
    let rewardResource: TradableResource | undefined
    let rewardAmount = creditReward

    if (useResourceReward) {
      const others = eligible.filter((r) => r !== resource)
      rewardResource = others[Math.floor(rng.next() * others.length)]
      rewardKind = 'resource'
      rewardAmount = computeGuildResourceReward(resource, quantity, rewardResource, indices)
    }

    offers.push({
      id: `guild-${refreshIndex}-${slot}`,
      resource,
      quantity,
      deadlineCycles,
      rewardKind,
      rewardResource,
      rewardAmount,
      depositCredits: computeGuildDeposit(resource, quantity, indices),
    })
  }

  return offers
}

export function normalizeMerchantGuild(value: unknown): MerchantGuildState {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return createDefaultMerchantGuild()
  }
  const record = value as Record<string, unknown>
  const offersRaw = Array.isArray(record.offers) ? record.offers : []
  const activeRaw = Array.isArray(record.active) ? record.active : []
  const cyclesUntilRefresh =
    typeof record.cyclesUntilRefresh === 'number' && Number.isFinite(record.cyclesUntilRefresh)
      ? Math.max(0, Math.floor(record.cyclesUntilRefresh))
      : GUILD_REFRESH_CYCLES

  const normalizeOffer = (entry: unknown, withRemaining: boolean): GuildContractOffer | GuildActiveContract | null => {
    if (entry == null || typeof entry !== 'object') return null
    const o = entry as Record<string, unknown>
    const resource = o.resource
    if (typeof resource !== 'string' || !TRADABLE_RESOURCES.includes(resource as TradableResource)) {
      return null
    }
    const quantity = typeof o.quantity === 'number' ? Math.max(1, Math.floor(o.quantity)) : 0
    const deadlineCycles =
      typeof o.deadlineCycles === 'number' ? Math.max(1, Math.floor(o.deadlineCycles)) : 0
    const rewardAmount =
      typeof o.rewardAmount === 'number' ? Math.max(1, Math.floor(o.rewardAmount)) : 0
    const depositCredits =
      typeof o.depositCredits === 'number' ? Math.max(0, Math.floor(o.depositCredits)) : 0
    const id = typeof o.id === 'string' ? o.id : `guild-restored-${resource}`
    const rewardKind = o.rewardKind === 'resource' ? 'resource' : 'credits'
    const rewardResource =
      typeof o.rewardResource === 'string' &&
      TRADABLE_RESOURCES.includes(o.rewardResource as TradableResource)
        ? (o.rewardResource as TradableResource)
        : undefined
    if (quantity <= 0 || deadlineCycles <= 0 || rewardAmount <= 0) return null
    if (rewardKind === 'resource' && rewardResource == null) return null
    const base: GuildContractOffer = {
      id,
      resource: resource as TradableResource,
      quantity,
      deadlineCycles,
      rewardKind,
      rewardResource: rewardKind === 'resource' ? rewardResource : undefined,
      rewardAmount,
      depositCredits,
    }
    if (!withRemaining) return base
    const cyclesRemaining =
      typeof o.cyclesRemaining === 'number'
        ? Math.max(0, Math.floor(o.cyclesRemaining))
        : deadlineCycles
    return { ...base, cyclesRemaining }
  }

  return {
    offers: offersRaw
      .map((entry) => normalizeOffer(entry, false))
      .filter((o): o is GuildContractOffer => o != null)
      .slice(0, GUILD_MAX_OFFERS),
    active: activeRaw
      .map((entry) => normalizeOffer(entry, true))
      .filter((o): o is GuildActiveContract => o != null)
      .slice(0, GUILD_MAX_ACTIVE),
    cyclesUntilRefresh,
  }
}

function isValidGuildOfferShape(
  entry: unknown,
  withRemaining: boolean
): entry is Record<string, unknown> {
  if (entry == null || typeof entry !== 'object' || Array.isArray(entry)) return false
  const o = entry as Record<string, unknown>
  const resource = o.resource
  if (typeof resource !== 'string' || !TRADABLE_RESOURCES.includes(resource as TradableResource)) {
    return false
  }
  const quantity = o.quantity
  const deadlineCycles = o.deadlineCycles
  const rewardAmount = o.rewardAmount
  const depositCredits = o.depositCredits
  const id = o.id
  const rewardKind = o.rewardKind
  if (typeof id !== 'string' || id.length === 0) return false
  if (typeof quantity !== 'number' || !Number.isFinite(quantity) || quantity < 1) return false
  if (Math.floor(quantity) !== quantity) return false
  if (typeof deadlineCycles !== 'number' || !Number.isFinite(deadlineCycles) || deadlineCycles < 1) {
    return false
  }
  if (Math.floor(deadlineCycles) !== deadlineCycles) return false
  if (typeof rewardAmount !== 'number' || !Number.isFinite(rewardAmount) || rewardAmount < 1) {
    return false
  }
  if (Math.floor(rewardAmount) !== rewardAmount) return false
  if (
    typeof depositCredits !== 'number' ||
    !Number.isFinite(depositCredits) ||
    depositCredits < 0
  ) {
    return false
  }
  if (Math.floor(depositCredits) !== depositCredits) return false
  if (rewardKind !== 'credits' && rewardKind !== 'resource') return false
  const rewardResource = o.rewardResource
  if (rewardKind === 'resource') {
    if (
      typeof rewardResource !== 'string' ||
      !TRADABLE_RESOURCES.includes(rewardResource as TradableResource)
    ) {
      return false
    }
  } else if (rewardResource !== undefined) {
    return false
  }
  if (withRemaining) {
    const cyclesRemaining = o.cyclesRemaining
    if (
      typeof cyclesRemaining !== 'number' ||
      !Number.isFinite(cyclesRemaining) ||
      cyclesRemaining < 0
    ) {
      return false
    }
    if (Math.floor(cyclesRemaining) !== cyclesRemaining) return false
  }
  return true
}

export function validateMerchantGuild(value: unknown): boolean {
  if (value === undefined) return true
  if (value == null || typeof value !== 'object' || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.offers) || !Array.isArray(record.active)) return false
  if (record.offers.length > GUILD_MAX_OFFERS || record.active.length > GUILD_MAX_ACTIVE) {
    return false
  }
  const cyclesUntilRefresh = record.cyclesUntilRefresh
  if (cyclesUntilRefresh !== undefined) {
    if (
      typeof cyclesUntilRefresh !== 'number' ||
      !Number.isFinite(cyclesUntilRefresh) ||
      cyclesUntilRefresh < 0 ||
      Math.floor(cyclesUntilRefresh) !== cyclesUntilRefresh
    ) {
      return false
    }
  }
  if (!record.offers.every((entry) => isValidGuildOfferShape(entry, false))) return false
  if (!record.active.every((entry) => isValidGuildOfferShape(entry, true))) return false
  return true
}

export function canAcceptGuildOffer(
  guild: MerchantGuildState,
  offerId: string,
  creditsAvailable: number
): boolean {
  if (guild.active.length >= GUILD_MAX_ACTIVE) return false
  const offer = guild.offers.find((o) => o.id === offerId)
  if (!offer) return false
  return creditsAvailable >= offer.depositCredits
}

export function acceptGuildOfferState(
  guild: MerchantGuildState,
  offerId: string
): MerchantGuildState | null {
  const offer = guild.offers.find((o) => o.id === offerId)
  if (!offer || guild.active.length >= GUILD_MAX_ACTIVE) return null
  return {
    ...guild,
    offers: guild.offers.filter((o) => o.id !== offerId),
    active: [
      ...guild.active,
      { ...offer, cyclesRemaining: offer.deadlineCycles },
    ],
  }
}

export function canDeliverGuildContract(
  contract: GuildActiveContract,
  resources: Resources
): boolean {
  return (resources[contract.resource] ?? 0) >= contract.quantity
}

export function deliverGuildContractResources(
  contract: GuildActiveContract,
  resources: Resources
): Resources {
  const next = { ...resources }
  next[contract.resource] = Math.max(0, next[contract.resource] - contract.quantity)
  if (contract.rewardKind === 'credits') {
    next.credits += contract.rewardAmount
  } else if (contract.rewardResource) {
    next[contract.rewardResource] += contract.rewardAmount
  }
  return next
}

export function removeActiveGuildContract(
  guild: MerchantGuildState,
  contractId: string
): MerchantGuildState {
  return {
    ...guild,
    active: guild.active.filter((c) => c.id !== contractId),
  }
}

export function guildAcceptMessage(offer: GuildContractOffer): string {
  const label = LORE.resourceLabels[offer.resource]
  return `Merchant Guild charter sealed — deliver ${offer.quantity} ${label} within ${offer.deadlineCycles} cycles.`
}

export function guildDeliverMessage(offer: GuildContractOffer): string {
  const label = LORE.resourceLabels[offer.resource]
  return `Guild convoy received ${offer.quantity} ${label}. Contract fulfilled and reward disbursed.`
}

export function guildFailMessage(offer: GuildContractOffer): string {
  const label = LORE.resourceLabels[offer.resource]
  return `Guild contract lapsed for ${offer.quantity} ${label} — deposit retained by the cartel brokers.`
}

export function guildAcceptBlockedMessage(reason: 'slots' | 'deposit'): string {
  if (reason === 'slots') {
    return 'Merchant Guild limit reached — honor existing charters before accepting another.'
  }
  return 'Insufficient sovereign-marks for the guild performance deposit.'
}

export function guildOfferStaleMessage(): string {
  return 'That charter listing is no longer on the board — offers refresh each cycle tranche.'
}

export function guildDeliverBlockedMessage(offer: GuildContractOffer, resources: Resources): string {
  const short = offer.quantity - (resources[offer.resource] ?? 0)
  const label = LORE.resourceLabels[offer.resource]
  return `Need ${Math.ceil(short)} more ${label}`
}

export function tickMerchantGuild(
  guild: MerchantGuildState,
  tickCountAfterAdvance: number,
  production: ProductionRates,
  indices: TradePriceIndices
): MerchantGuildTickResult {
  const events: MerchantGuildTickResult['events'] = []
  let nextGuild = guild

  const activeAfterExpiry: GuildActiveContract[] = []
  for (const contract of nextGuild.active) {
    const remaining = contract.cyclesRemaining - 1
    if (remaining <= 0) {
      events.push({ type: 'warning', message: guildFailMessage(contract) })
    } else {
      activeAfterExpiry.push({ ...contract, cyclesRemaining: remaining })
    }
  }
  nextGuild = { ...nextGuild, active: activeAfterExpiry }

  let cyclesUntilRefresh = Math.max(0, nextGuild.cyclesUntilRefresh - 1)
  if (cyclesUntilRefresh === 0) {
    const refreshIndex = Math.floor(tickCountAfterAdvance / GUILD_REFRESH_CYCLES)
    nextGuild = {
      ...nextGuild,
      offers: generateGuildOffers(refreshIndex, production, indices),
      cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
    }
  } else {
    nextGuild = { ...nextGuild, cyclesUntilRefresh }
  }

  return { guild: nextGuild, events }
}

export function initialMerchantGuildForProduction(
  production: ProductionRates,
  indices: TradePriceIndices
): MerchantGuildState {
  return {
    offers: generateGuildOffers(0, production, indices),
    active: [],
    cyclesUntilRefresh: GUILD_REFRESH_CYCLES,
  }
}