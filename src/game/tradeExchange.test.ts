import { describe, expect, it } from 'vitest'
import {
  TRADE_BATCH_SIZES,
  TRADE_PRICE_INDEX_DEFAULT,
  TRADE_PRICE_INDEX_MAX,
  TRADE_PRICE_INDEX_MIN,
  TRADE_SELL_SPREAD,
  applyBuyPriceImpact,
  applySellPriceImpact,
  canAffordTradeBuy,
  canAffordTradeSell,
  createDefaultTradePriceIndices,
  driftTradePriceIndices,
  executeTradeBuy,
  executeTradeSell,
  getBuyBatchCredits,
  getPriceTrend,
  getSellBatchCredits,
  normalizeTradePriceIndices,
  roundTripTradeCreditDelta,
  tradeBuyCost,
} from './tradeExchange'

describe('trade exchange pricing', () => {
  it('scales buy and sell quotes with price index', () => {
    const indices = createDefaultTradePriceIndices()
    expect(getBuyBatchCredits('minerals', 50, indices)).toBe(100)
    expect(getSellBatchCredits('minerals', 50, indices)).toBe(
      Math.floor(100 * TRADE_SELL_SPREAD)
    )

    const high = { ...indices, minerals: 1.5 }
    expect(getBuyBatchCredits('minerals', 50, high)).toBe(150)
    expect(getPriceTrend(1.5)).toBe('up')
    expect(getPriceTrend(0.8)).toBe('down')
    expect(getPriceTrend(1)).toBe('flat')
  })

  it('raises index on buy and lowers on sell within clamp bounds', () => {
    let indices = createDefaultTradePriceIndices()
    const afterBuy = applyBuyPriceImpact(indices, 'energy')
    expect(afterBuy.energy).toBeGreaterThan(indices.energy)
    indices = { ...indices, energy: TRADE_PRICE_INDEX_MIN }
    expect(applySellPriceImpact(indices, 'energy').energy).toBe(TRADE_PRICE_INDEX_MIN)
    indices = { ...indices, energy: TRADE_PRICE_INDEX_MAX }
    expect(applyBuyPriceImpact(indices, 'energy').energy).toBe(TRADE_PRICE_INDEX_MAX)
  })

  it('drifts indices toward 1.0 each mandate cycle', () => {
    const skewed = { minerals: 1.4, energy: 0.7, food: TRADE_PRICE_INDEX_DEFAULT }
    const drifted = driftTradePriceIndices(skewed)
    expect(drifted.minerals).toBeLessThan(skewed.minerals)
    expect(drifted.minerals).toBeGreaterThan(TRADE_PRICE_INDEX_DEFAULT)
    expect(drifted.energy).toBeGreaterThan(skewed.energy)
    expect(drifted.energy).toBeLessThan(TRADE_PRICE_INDEX_DEFAULT)
    expect(drifted.food).toBe(TRADE_PRICE_INDEX_DEFAULT)
  })

  it('buy-then-sell round trip always loses credits', () => {
    for (const batchSize of TRADE_BATCH_SIZES) {
      for (const resource of ['minerals', 'energy', 'food'] as const) {
        expect(roundTripTradeCreditDelta(resource, batchSize)).toBeLessThan(0)
      }
    }
  })

  it('checks affordability for buy and sell', () => {
    const indices = createDefaultTradePriceIndices()
    const poor = { minerals: 0, energy: 0, food: 0, credits: 5 }
    const stocked = { minerals: 500, energy: 500, food: 500, credits: 500 }
    expect(canAffordTradeBuy(poor, 'minerals', 50, indices)).toBe(false)
    expect(canAffordTradeBuy(stocked, 'minerals', 50, indices)).toBe(true)
    expect(canAffordTradeSell(poor, 'minerals', 50)).toBe(false)
    expect(canAffordTradeSell(stocked, 'minerals', 50)).toBe(true)
  })

  it('executes buy and sell updating stockpiles', () => {
    const indices = createDefaultTradePriceIndices()
    const start = { minerals: 10, energy: 10, food: 10, credits: 200 }
    const bought = executeTradeBuy(start, indices, 'food', 50)
    expect(bought).not.toBeNull()
    if (!bought) return
    expect(bought.resources.food).toBe(60)
    expect(bought.resources.credits).toBe(
      start.credits - tradeBuyCost('food', 50, indices).credits
    )

    const sold = executeTradeSell(bought.resources, bought.indices, 'food', 50)
    expect(sold).not.toBeNull()
    if (!sold) return
    expect(sold.resources.food).toBe(10)
    expect(sold.resources.credits).toBeLessThan(start.credits)
  })

  it('defaults missing save indices to 1.0', () => {
    expect(normalizeTradePriceIndices(undefined)).toEqual(createDefaultTradePriceIndices())
    expect(normalizeTradePriceIndices({ minerals: 1.2 })).toMatchObject({ minerals: 1.2 })
    expect(normalizeTradePriceIndices({ minerals: 'bad' })).toEqual(createDefaultTradePriceIndices())
  })
})