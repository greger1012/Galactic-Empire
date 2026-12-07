import { useCallback, useId, useMemo, useState, type KeyboardEvent } from 'react'
import {
  formatReadableResourceDelta,
  formatReadableResourceNumber,
} from '../game/readableResourceNumber'
import {
  formatResourceBarTooltipLines,
  getResourceStorageCap,
} from '../game/resourceBarTooltip'
import type { ResourceType } from '../game/types'

interface ResourceBarItemProps {
  resourceKey: ResourceType
  fullName: string
  description: string
  icon: string
  shortLabel: string
  amount: number
  netPerCycle: number
  production: number
  consumption: number
  note?: string
  belowReserve?: boolean
}

export function ResourceBarItem({
  resourceKey,
  fullName,
  description,
  icon,
  shortLabel,
  amount,
  netPerCycle,
  production,
  consumption,
  note,
  belowReserve = false,
}: ResourceBarItemProps) {
  const tooltipId = useId()
  const [open, setOpen] = useState(false)
  const storageCap = getResourceStorageCap(resourceKey)

  const tooltipLines = useMemo(
    () =>
      formatResourceBarTooltipLines({
        fullName,
        amount,
        netPerCycle,
        production,
        consumption,
        storageCap,
        note,
      }),
    [fullName, amount, netPerCycle, production, consumption, storageCap, note]
  )

  const show = useCallback(() => setOpen(true), [])
  const hide = useCallback(() => setOpen(false), [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      event.currentTarget.blur()
    }
  }

  const deltaClass = netPerCycle > 0 ? 'positive' : netPerCycle < 0 ? 'negative' : 'neutral'

  return (
    <div
      className={`resource-item${belowReserve ? ' resource-item--below-reserve' : ''}`}
      tabIndex={0}
      data-resource={resourceKey}
      data-below-reserve={belowReserve ? 'true' : undefined}
      aria-label={fullName}
      aria-describedby={open ? tooltipId : undefined}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onKeyDown={onKeyDown}
    >
      <span className="resource-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="resource-label">{shortLabel}</span>
      {belowReserve && (
        <span
          className="resource-reserve-marker"
          aria-hidden="true"
          data-testid={`resource-below-reserve-${resourceKey}`}
        />
      )}
      <span className="resource-amounts">
        <span className="resource-value">{formatReadableResourceNumber(amount)}</span>
        <span className={`resource-delta ${deltaClass}`}>
          {formatReadableResourceDelta(netPerCycle)}
        </span>
      </span>
      {open && (
        <div
          id={tooltipId}
          role="tooltip"
          className="resource-bar-tooltip"
          data-testid="resource-bar-tooltip"
        >
          <strong className="resource-bar-tooltip-title">{tooltipLines.title}</strong>
          <span className="resource-bar-tooltip-amount">{tooltipLines.amount}</span>
          <span className="resource-bar-tooltip-net">{tooltipLines.netPerCycle}</span>
          <span className="resource-bar-tooltip-breakdown">{tooltipLines.breakdown}</span>
          {tooltipLines.cap && (
            <span className="resource-bar-tooltip-cap">{tooltipLines.cap}</span>
          )}
          {tooltipLines.note && (
            <span className="resource-bar-tooltip-note">{tooltipLines.note}</span>
          )}
          <span className="resource-bar-tooltip-desc">{description}</span>
        </div>
      )}
    </div>
  )
}
