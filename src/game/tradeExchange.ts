import { isAffordable } from './affordability'
import type { ResourceType, Resources } from './types'

export type TradableResource = Exclude<ResourceType, 'credits'>

export const TRADABLE_RESOURCES: TradableResource[] = ['minerals', 'energy', 'food', 'alloys']

export const TRADE_BATCH_SIZES = [50, 250] as const
export type TradeBatchSize = (typeof TRADE_BATCH_SIZES)[number]

/** Credits per resource unit at price index 1.0 */
export const TRADE_BASE_UNIT_PRICE: Record<TradableResource, number> = {
  minerals: 2,
  energy: 3,
  food: 2,
  alloys: 10,
}

export const TRADE_PRICE_INDEX_DEFAULT = 1
export const TRADE_PRICE_INDEX_MIN = 0.5
export const TRADE_PRICE_INDEX_MAX = 2

/** Sell quotes use this fraction of the buy unit price (blocks buy-sell arbitrage). */
export const TRADE_SELL_SPREAD = 0.8

export const TRADE_BUY_INDEX_STEP = 0.04
export const TRADE_SELL_INDEX_STEP = 0.04
export const TRADE_INDEX_DRIFT_RATE = 0.06

export type TradePriceIndices = Record<TradableResource, number>

export type PriceTrend = 'up' | 'down' | 'flat'

export function createDefaultTradePriceIndices(): TradePriceIndices {
  return {
    minerals: TRADE_PRICE_INDEX_DEFAULT,
    energy: TRADE_PRICE_INDEX_DEFAULT,
    food: TRADE_PRICE_INDEX_DEFAULT,
    alloys: TRADE_PRICE_INDEX_DEFAULT,
  }
}

export function clampPriceIndex(index: number): number {
  if (!Number.isFinite(index)) return TRADE_PRICE_INDEX_DEFAULT
  return Math.min(TRADE_PRICE_INDEX_MAX, Math.max(TRADE_PRICE_INDEX_MIN, index))
}

export function isTradableResource(value: unknown): value is TradableResource {
  return typeof value === 'string' && TRADABLE_RESOURCES.includes(value as TradableResource)
}

export function isTradeBatchSize(value: unknown): value is TradeBatchSize {
  return typeof value === 'number' && (TRADE_BATCH_SIZES as readonly number[]).includes(value)
}

export function getPriceTrend(index: number): PriceTrend {
  const clamped = clampPriceIndex(index)
  if (clamped > TRADE_PRICE_INDEX_DEFAULT + 0.02) return 'up'
  if (clamped < TRADE_PRICE_INDEX_DEFAULT - 0.02) return 'down'
  return 'flat'
}

export function getBuyUnitPrice(resource: TradableResource, indices: TradePriceIndices): number {
  const base = TRADE_BASE_UNIT_PRICE[resource]
  const index = clampPriceIndex(indices[resource])
  return base * index
}

export function getSellUnitPrice(resource: TradableResource, indices: TradePriceIndices): number {
  return getBuyUnitPrice(resource, indices) * TRADE_SELL_SPREAD
}

export function getBuyBatchCredits(
  resource: TradableResource,
  batchSize: TradeBatchSize,
  indices: TradePriceIndices
): number {
  return Math.ceil(getBuyUnitPrice(resource, indices) * batchSize)
}

export function getSellBatchCredits(
  resource: TradableResource,
  batchSize: TradeBatchSize,
  indices: TradePriceIndices
): number {
  return Math.floor(getSellUnitPrice(resource, indices) * batchSize)
}

export function applyBuyPriceImpact(
  indices: TradePriceIndices,
  resource: TradableResource
): TradePriceIndices {
  return {
    ...indices,
    [resource]: clampPriceIndex(indices[resource] + TRADE_BUY_INDEX_STEP),
  }
}

export function applySellPriceImpact(
  indices: TradePriceIndices,
  resource: TradableResource
): TradePriceIndices {
  return {
    ...indices,
    [resource]: clampPriceIndex(indices[resource] - TRADE_SELL_INDEX_STEP),
  }
}

export function driftTradePriceIndices(indices: TradePriceIndices): TradePriceIndices {
  const next = { ...indices }
  for (const resource of TRADABLE_RESOURCES) {
    const current = clampPriceIndex(next[resource])
    next[resource] = clampPriceIndex(
      current + (TRADE_PRICE_INDEX_DEFAULT - current) * TRADE_INDEX_DRIFT_RATE
    )
  }
  return next
}

export function tradeBuyCost(
  resource: TradableResource,
  batchSize: TradeBatchSize,
  indices: TradePriceIndices
): Resources {
  return {
    minerals: 0,
    energy: 0,
    food: 0,
    credits: getBuyBatchCredits(resource, batchSize, indices),
    alloys: 0,
  }
}

export function tradeSellCost(resource: TradableResource, batchSize: TradeBatchSize): Resources {
  return {
    minerals: resource === 'minerals' ? batchSize : 0,
    energy: resource === 'energy' ? batchSize : 0,
    food: resource === 'food' ? batchSize : 0,
    credits: 0,
    alloys: resource === 'alloys' ? batchSize : 0,
  }
}

export function canAffordTradeBuy(
  resources: Resources,
  resource: TradableResource,
  batchSize: TradeBatchSize,
  indices: TradePriceIndices
): boolean {
  return isAffordable(resources, tradeBuyCost(resource, batchSize, indices))
}

export function canAffordTradeSell(
  resources: Resources,
  resource: TradableResource,
  batchSize: TradeBatchSize
): boolean {
  return isAffordable(resources, tradeSellCost(resource, batchSize))
}

export interface TradeExecutionResult {
  resources: Resources
  indices: TradePriceIndices
}

export function executeTradeBuy(
  resources: Resources,
  indices: TradePriceIndices,
  resource: TradableResource,
  batchSize: TradeBatchSize
): TradeExecutionResult | null {
  const cost = tradeBuyCost(resource, batchSize, indices)
  if (!isAffordable(resources, cost)) return null
  return {
    resources: {
      ...resources,
      credits: resources.credits - cost.credits,
      [resource]: resources[resource] + batchSize,
    },
    indices: applyBuyPriceImpact(indices, resource),
  }
}

export function executeTradeSell(
  resources: Resources,
  indices: TradePriceIndices,
  resource: TradableResource,
  batchSize: TradeBatchSize
): TradeExecutionResult | null {
  const cost = tradeSellCost(resource, batchSize)
  if (!isAffordable(resources, cost)) return null
  const payout = getSellBatchCredits(resource, batchSize, indices)
  return {
    resources: {
      ...resources,
      credits: resources.credits + payout,
      [resource]: resources[resource] - batchSize,
    },
    indices: applySellPriceImpact(indices, resource),
  }
}

/** Credits lost when buying then selling the same batch at unchanged prices (spread + rounding). */
export function roundTripTradeCreditDelta(
  resource: TradableResource,
  batchSize: TradeBatchSize,
  indices: TradePriceIndices = createDefaultTradePriceIndices()
): number {
  const buyCredits = getBuyBatchCredits(resource, batchSize, indices)
  const sellCredits = getSellBatchCredits(resource, batchSize, indices)
  return sellCredits - buyCredits
}

export function validateTradePriceIndices(value: unknown): TradePriceIndices | null {
  if (value == null || typeof value !== 'object' || Array.isArray(value)) {
    return null
  }
  const record = value as Record<string, unknown>
  const result = createDefaultTradePriceIndices()
  for (const resource of TRADABLE_RESOURCES) {
    if (!(resource in record)) continue
    const entry = record[resource]
    if (typeof entry !== 'number' || !Number.isFinite(entry)) return null
    result[resource] = clampPriceIndex(entry)
  }
  return result
}

export function normalizeTradePriceIndices(value: unknown): TradePriceIndices {
  return validateTradePriceIndices(value) ?? createDefaultTradePriceIndices()
}
