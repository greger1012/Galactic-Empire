import { useId, useMemo } from 'react'
import { formatShortfallHint, getResourceShortfalls } from '../game/affordability'
import { LORE } from '../game/lore'
import {
  GUILD_MAX_ACTIVE,
  type GuildContractOffer,
  type GuildActiveContract,
} from '../game/merchantGuild'
import {
  appendReserveSpendHint,
  formatReserveSpendWarnings,
  getReserveSpendWarnings,
} from '../game/strategicReserves'
import { useGameStore } from '../store/gameStore'
import type { Resources } from '../game/types'

const RESOURCE_ICONS: Record<string, string> = {
  minerals: '⛏️',
  energy: '⚡',
  food: '🌾',
  alloys: '🔩',
}

function formatReward(offer: GuildContractOffer | GuildActiveContract): string {
  if (offer.rewardKind === 'credits') {
    return `⚜️${offer.rewardAmount}`
  }
  const label = offer.rewardResource ? LORE.resourceLabels[offer.rewardResource] : 'Goods'
  const icon = offer.rewardResource ? RESOURCE_ICONS[offer.rewardResource] ?? '' : ''
  return `${icon}${offer.rewardAmount} ${label}`
}

function deliverCost(contract: GuildActiveContract): Resources {
  return {
    minerals: 0,
    energy: 0,
    food: 0,
    credits: 0,
    alloys: 0,
    [contract.resource]: contract.quantity,
  }
}

function GuildOfferCard({ offer }: { offer: GuildContractOffer }) {
  const resources = useGameStore((s) => s.resources)
  const activeCount = useGameStore((s) => s.merchantGuild.active.length)
  const acceptGuildContract = useGameStore((s) => s.acceptGuildContract)
  const hintId = useId()

  const depositCost = useMemo(
    () => ({
      minerals: 0,
      energy: 0,
      food: 0,
      credits: offer.depositCredits,
      alloys: 0,
    }),
    [offer.depositCredits]
  )
  const canAccept = activeCount < GUILD_MAX_ACTIVE && resources.credits >= offer.depositCredits
  const hint = formatShortfallHint(getResourceShortfalls(resources, depositCost))

  return (
    <article className="merchant-guild-card" data-testid={`guild-offer-${offer.id}`}>
      <header className="merchant-guild-card-header">
        <span className="merchant-guild-cargo">
          {RESOURCE_ICONS[offer.resource]}{' '}
          {offer.quantity} {LORE.resourceLabels[offer.resource]}
        </span>
        <span className="merchant-guild-deadline">{offer.deadlineCycles} cycles</span>
      </header>
      <p className="merchant-guild-reward" data-testid={`guild-offer-reward-${offer.id}`}>
        Reward {formatReward(offer)}
      </p>
      <p className="merchant-guild-deposit">Deposit ⚜️{offer.depositCredits}</p>
      <button
        type="button"
        className="btn btn-secondary btn-compact"
        disabled={!canAccept}
        onClick={() => acceptGuildContract(offer.id)}
        aria-describedby={!canAccept && hint ? hintId : undefined}
        data-testid={`guild-accept-${offer.id}`}
      >
        Accept charter
      </button>
      {!canAccept && hint && (
        <span id={hintId} className="merchant-guild-hint" role="status">
          {hint}
        </span>
      )}
      {!canAccept && activeCount >= GUILD_MAX_ACTIVE && !hint && (
        <span className="merchant-guild-hint" role="status">
          Two active charters already — deliver or wait for lapse.
        </span>
      )}
    </article>
  )
}

function GuildActiveCard({ contract }: { contract: GuildActiveContract }) {
  const resources = useGameStore((s) => s.resources)
  const strategicReserveFloors = useGameStore((s) => s.strategicReserveFloors)
  const deliverGuildContract = useGameStore((s) => s.deliverGuildContract)
  const hintId = useId()

  const cost = deliverCost(contract)
  const canDeliver = (resources[contract.resource] ?? 0) >= contract.quantity
  const reserveHint = formatReserveSpendWarnings(
    getReserveSpendWarnings(resources, cost, strategicReserveFloors)
  )
  const hint = appendReserveSpendHint(
    formatShortfallHint(getResourceShortfalls(resources, cost)),
    reserveHint
  )

  return (
    <article className="merchant-guild-card merchant-guild-card--active" data-testid={`guild-active-${contract.id}`}>
      <header className="merchant-guild-card-header">
        <span className="merchant-guild-cargo">
          {RESOURCE_ICONS[contract.resource]}{' '}
          {contract.quantity} {LORE.resourceLabels[contract.resource]}
        </span>
        <span
          className="merchant-guild-countdown"
          data-testid={`guild-countdown-${contract.id}`}
          aria-label={`${contract.cyclesRemaining} mandate cycles remaining`}
        >
          {contract.cyclesRemaining}c left
        </span>
      </header>
      <p className="merchant-guild-reward">Reward {formatReward(contract)}</p>
      <button
        type="button"
        className="btn btn-primary btn-compact"
        disabled={!canDeliver}
        onClick={() => deliverGuildContract(contract.id)}
        aria-describedby={hint ? hintId : undefined}
        title={hint || undefined}
        data-testid={`guild-deliver-${contract.id}`}
      >
        Deliver cargo
      </button>
      {hint && (
        <span
          id={hintId}
          className="merchant-guild-hint"
          role={!canDeliver ? 'status' : undefined}
        >
          {hint}
        </span>
      )}
    </article>
  )
}

export function MerchantGuildPanel() {
  const guild = useGameStore((s) => s.merchantGuild)

  return (
    <section className="panel merchant-guild-panel" data-testid="merchant-guild-panel">
      <h2>Merchant Guild Contracts</h2>
      <p className="merchant-guild-intro">
        Pan-galactic couriers post delivery charters for a modest deposit and a premium above exchange rates.
        Fresh listings every few mandate cycles.
      </p>
      <p className="merchant-guild-refresh" aria-live="off">
        Next charter refresh in {guild.cyclesUntilRefresh} cycle
        {guild.cyclesUntilRefresh === 1 ? '' : 's'}
      </p>

      {guild.active.length > 0 && (
        <div className="merchant-guild-section">
          <h3 className="merchant-guild-section-title">Active charters</h3>
          <div className="merchant-guild-grid">
            {guild.active.map((contract) => (
              <GuildActiveCard key={contract.id} contract={contract} />
            ))}
          </div>
        </div>
      )}

      <div className="merchant-guild-section">
        <h3 className="merchant-guild-section-title">Open offers</h3>
        {guild.offers.length === 0 ? (
          <p className="merchant-guild-empty" role="status">
            No charters match current industrial output — expand production or wait for the next refresh.
          </p>
        ) : (
          <div className="merchant-guild-grid">
            {guild.offers.map((offer) => (
              <GuildOfferCard key={offer.id} offer={offer} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}