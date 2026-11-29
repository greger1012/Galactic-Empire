import { formatResourceDeltaTooltip } from './engine'
import type { ResourceType } from './types'

/** Stockpile display for tooltips — up to one decimal, matching cycle amount rounding. */
export function formatResourceAmountOneDecimal(value: number): string {
  const rounded = Math.round(value * 10) / 10
  if (Number.isInteger(rounded)) return String(rounded)
  return rounded.toFixed(1)
}

/** Signed net production label for mandate-cycle tooltips. */
export function formatResourceNetPerCycleLabel(net: number): string {
  const rounded = Math.round(net * 10) / 10
  if (rounded === 0) return '0 per cycle'
  const abs = formatResourceAmountOneDecimal(Math.abs(net))
  return `${rounded > 0 ? '+' : '-'}${abs} per cycle`
}

/** Returns a per-resource storage cap when the rules define one. */
export function getResourceStorageCap(_resource: ResourceType): number | undefined {
  return undefined
}

export interface ResourceBarTooltipModel {
  fullName: string
  amount: number
  netPerCycle: number
  production: number
  consumption: number
  storageCap?: number
  description?: string
  /** Extra status line, e.g. alloy foundries running short of inputs. */
  note?: string
}

export interface ResourceBarTooltipLines {
  title: string
  amount: string
  netPerCycle: string
  breakdown: string
  cap?: string
  note?: string
}

export function formatResourceBarTooltipLines(
  model: ResourceBarTooltipModel
): ResourceBarTooltipLines {
  return {
    title: model.fullName,
    amount: formatResourceAmountOneDecimal(model.amount),
    netPerCycle: formatResourceNetPerCycleLabel(model.netPerCycle),
    breakdown: formatResourceDeltaTooltip(model.production, model.consumption),
    cap:
      model.storageCap != null
        ? `Cap: ${formatResourceAmountOneDecimal(model.storageCap)}`
        : undefined,
    note: model.note,
  }
}

export function formatResourceBarTooltipText(model: ResourceBarTooltipModel): string {
  const lines = formatResourceBarTooltipLines(model)
  const parts = [lines.title, lines.amount, lines.netPerCycle, lines.breakdown]
  if (lines.cap) parts.push(lines.cap)
  if (lines.note) parts.push(lines.note)
  return parts.join('\n')
}
