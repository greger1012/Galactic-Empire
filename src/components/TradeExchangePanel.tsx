import { useId, useMemo } from 'react'
import {
  TRADE_BATCH_SIZES,
  TRADABLE_RESOURCES,
  type TradeBatchSize,
  type TradableResource,
  canAffordTradeBuy,
  canAffordTradeSell,
  getBuyBatchCredits,
  getPriceTrend,
  getSellBatchCredits,
  tradeBuyCost,
  tradeSellCost,
} from '../game/tradeExchange'
import { LORE } from '../game/lore'
import { formatShortfallHint, getResourceShortfalls } from '../game/affordability'
import {
  appendReserveSpendHint,
  formatReserveSpendWarnings,
  getReserveSpendWarnings,
} from '../game/strategicReserves'
import { useGameStore } from '../store/gameStore'

const RESOURCE_ICONS: Record<TradableResource, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  alloys: '🔩',
}

const TREND_GLYPH: Record<ReturnType<typeof getPriceTrend>, string> = {
  up: '▲',
  down: '▼',
  flat: '▬',
}

function trendLabel(trend: ReturnType<typeof getPriceTrend>): string {
  if (trend === 'up') return 'Above baseline'
  if (trend === 'down') return 'Below baseline'
  return 'At baseline'
}

function TradeBatchRow({
  resource,
  batchSize,
}: {
  resource: TradableResource
  batchSize: TradeBatchSize
}) {
  const resources = useGameStore((s) => s.resources)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const indices = useGameStore((s) => s.tradePriceIndices)
  const buyOnExchange = useGameStore((s) => s.buyOnExchange)
  const sellOnExchange = useGameStore((s) => s.sellOnExchange)
  const buyHintId = useId()
  const sellHintId = useId()

  const buyCredits = useMemo(
    () => getBuyBatchCredits(resource, batchSize, indices),
    [resource, batchSize, indices]
  )
  const sellCredits = useMemo(
    () => getSellBatchCredits(resource, batchSize, indices),
    [resource, batchSize, indices]
  )
  const trend = getPriceTrend(indices[resource])

  const canBuy = canAffordTradeBuy(resources, resource, batchSize, indices)
  const canSell = canAffordTradeSell(resources, resource, batchSize)
  const buyHint = formatShortfallHint(getResourceShortfalls(resources, tradeBuyCost(resource, batchSize, indices)))
  const sellCost = tradeSellCost(resource, batchSize)
  const sellReserveHint = formatReserveSpendWarnings(
    getReserveSpendWarnings(resources, sellCost, strategicReserveFloors)
  )
  const sellHint = appendReserveSpendHint(
    formatShortfallHint(getResourceShortfalls(resources, sellCost)),
    sellReserveHint
  )

  return (
    <div className="trade-exchange-batch" data-testid={`trade-batch-${resource}-${batchSize}`}>
      <div className="trade-exchange-batch-head">
        <span className="trade-exchange-batch-size">Lot ×{batchSize}</span>
        <span
          className={`trade-exchange-trend trade-exchange-trend--${trend}`}
          title={trendLabel(trend)}
          aria-label={`Price trend: ${trendLabel(trend)}`}
        >
          {TREND_GLYPH[trend]}
        </span>
      </div>
      <div className="trade-exchange-quotes">
        <span>Buy ⚜️{buyCredits}</span>
        <span>Sell ⚜️{sellCredits}</span>
      </div>
      <div className="trade-exchange-actions">
        <button
          type="button"
          className="btn btn-secondary btn-compact"
          disabled={!canBuy}
          onClick={() => buyOnExchange(resource, batchSize)}
          aria-describedby={!canBuy && buyHint ? buyHintId : undefined}
          title={buyHint || undefined}
          data-testid={`trade-buy-${resource}-${batchSize}`}
        >
          Buy
        </button>
        <button
          type="button"
          className="btn btn-ghost btn-compact"
          disabled={!canSell}
          onClick={() => sellOnExchange(resource, batchSize)}
          aria-describedby={sellHint ? sellHintId : undefined}
          title={sellHint || undefined}
          data-testid={`trade-sell-${resource}-${batchSize}`}
        >
          Sell
        </button>
      </div>
      {!canBuy && buyHint && (
        <span id={buyHintId} className="trade-exchange-hint" role="status">
          {buyHint}
        </span>
      )}
      {sellHint && (
        <span id={sellHintId} className="trade-exchange-hint" role="status">
          {sellHint}
        </span>
      )}
    </div>
  )
}

export function TradeExchangePanel() {
  const indices = useGameStore((s) => s.tradePriceIndices)

  return (
    <section className="panel trade-exchange-panel" data-testid="trade-exchange-panel">
      <h2>Galactic Trade Exchange</h2>
      <p className="trade-exchange-intro">
        Imperial bulk ledger: prices follow supply and demand, reset toward baseline each mandate cycle.
      </p>
      <div className="trade-exchange-grid">
        {TRADABLE_RESOURCES.map((resource) => (
          <article key={resource} className="trade-exchange-card" data-testid={`trade-card-${resource}`}>
            <header className="trade-exchange-card-header">
              <span className="trade-exchange-resource">
                {RESOURCE_ICONS[resource]} {LORE.resourceLabels[resource]}
              </span>
              <span className="trade-exchange-index" title="Current price index">
                ×{indices[resource].toFixed(2)}
              </span>
            </header>
            {TRADE_BATCH_SIZES.map((batchSize) => (
              <TradeBatchRow key={batchSize} resource={resource} batchSize={batchSize} />
            ))}
          </article>
        ))}
      </div>
    </section>
  )
}
