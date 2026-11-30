import { SHIP_INFO } from './constants'
import { canAfford, createEvent, getBuildingLevel, getShipCost, meetsShipyardRequirement } from './engine'
import { getTechModifiers } from './research'
import type { Fleet, GameEvent, GameState, Resources, ShipType } from './types'

export const SHIPYARD_QUEUE_MAX = 5

export interface ShipyardPaidOrder {
  shipType: ShipType
  paidCost: Resources
}

export interface ShipyardActiveBuild extends ShipyardPaidOrder {
  cyclesRemaining: number
  totalCycles: number
}

export interface ShipyardQueuedOrder extends ShipyardPaidOrder {
  id: string
}

export interface ShipyardBuildState {
  current: ShipyardActiveBuild | null
  queue: ShipyardQueuedOrder[]
  /** Starts on the cycle after the previous hull leaves the slips. */
  pendingStart: ShipyardPaidOrder | null
}

export const DEFAULT_SHIPYARD_BUILD: ShipyardBuildState = {
  current: null,
  queue: [],
  pendingStart: null,
}

let shipyardOrderCounter = 0

export function resetShipyardOrderIdsForTests(): void {
  shipyardOrderCounter = 0
}

export function nextShipyardOrderId(): string {
  return `sq-${++shipyardOrderCounter}`
}

export function addResources(resources: Resources, refund: Resources): Resources {
  return {
    minerals: resources.minerals + refund.minerals,
    energy: resources.energy + refund.energy,
    food: resources.food + refund.food,
    credits: resources.credits + refund.credits,
    alloys: resources.alloys + refund.alloys,
  }
}

export function getShipBuildTime(shipType: ShipType): number {
  return SHIP_INFO[shipType].buildTime
}

export function isShipyardQueueFull(build: ShipyardBuildState): boolean {
  return build.queue.length >= SHIPYARD_QUEUE_MAX
}

export type ShipyardEnqueueBlockReason = 'no_shipyard' | 'tier' | 'unaffordable' | 'queue_full'

export function shipyardHasForge(planets: GameState['planets']): boolean {
  return planets
    .filter((p) => p.owner === 'player')
    .some((p) => getBuildingLevel(p, 'shipyard') > 0)
}

export function getShipyardEnqueueBlockReason(
  planets: GameState['planets'],
  resources: Resources,
  build: ShipyardBuildState,
  shipType: ShipType,
  researched: string[]
): ShipyardEnqueueBlockReason | null {
  if (!shipyardHasForge(planets)) return 'no_shipyard'
  if (!meetsShipyardRequirement(shipType, planets)) return 'tier'
  const cost = getShipCost(shipType, getTechModifiers(researched))
  if (!canAfford(resources, cost)) return 'unaffordable'
  const needsQueueSlot = build.current != null || build.pendingStart != null
  if (needsQueueSlot && isShipyardQueueFull(build)) return 'queue_full'
  return null
}

export function formatShipyardEnqueueBlock(
  reason: ShipyardEnqueueBlockReason,
  shipType: ShipType
): string {
  switch (reason) {
    case 'no_shipyard':
      return 'Construct a Void Forge Annexe before commissioning voidships.'
    case 'tier': {
      const required = SHIP_INFO[shipType].minShipyardLevel
      return `${SHIP_INFO[shipType].name} requires Void Forge tier ${required} or higher.`
    }
    case 'unaffordable':
      return 'Stockpiles cannot cover the posted hull cost.'
    case 'queue_full':
      return `The forge queue holds ${SHIPYARD_QUEUE_MAX} waiting hulls — cancel one or wait for the slips to clear.`
    default:
      return ''
  }
}

export function shipyardBuildStartMessage(shipType: ShipType): string {
  return `Void Forge slips claim a new keel: ${SHIP_INFO[shipType].name} assembly has begun.`
}

export function shipyardBuildCompleteMessage(shipType: ShipType): string {
  return `${SHIP_INFO[shipType].name} clears the berth and joins the Iron Suns armada.`
}

export function shipyardQueuedMessage(shipType: ShipType): string {
  return `${SHIP_INFO[shipType].name} queued at the Void Forge — resources locked to the order.`
}

export function shipyardCancelRefundMessage(shipType: ShipType): string {
  return `Queued ${SHIP_INFO[shipType].name} struck from the forge manifest; reserves returned in full.`
}

export function hasShipyardOrders(build: ShipyardBuildState): boolean {
  return build.current != null || build.pendingStart != null || build.queue.length > 0
}

export function formatShipyardAssemblyAdvisory(build: ShipyardBuildState): string | undefined {
  if (!hasShipyardOrders(build)) return undefined

  const { currentEta, queueEtas } = computeShipyardQueueEtas(build)
  const segments: string[] = []

  if (build.current) {
    const name = SHIP_INFO[build.current.shipType].name
    const eta = currentEta ?? build.current.cyclesRemaining
    const cycleWord = eta === 1 ? 'cycle' : 'cycles'
    segments.push(`${name} on the slips (${eta} ${cycleWord} to berth)`)
  }

  if (build.pendingStart && !build.current) {
    const name = SHIP_INFO[build.pendingStart.shipType].name
    segments.push(`${name} turns keel on the next mandate cycle`)
  }

  build.queue.forEach((order, index) => {
    const name = SHIP_INFO[order.shipType].name
    const eta = queueEtas[index] ?? getShipBuildTime(order.shipType)
    const cycleWord = eta === 1 ? 'cycle' : 'cycles'
    segments.push(`queued ${name} (ETA ${eta} ${cycleWord})`)
  })

  return `Void Forge assembly: ${segments.join('; ')}.`
}

export function computeShipyardQueueEtas(build: ShipyardBuildState): {
  currentEta: number | null
  queueEtas: number[]
} {
  let offset = 0
  if (build.current) {
    offset = build.current.cyclesRemaining
  } else if (build.pendingStart) {
    offset = getShipBuildTime(build.pendingStart.shipType)
  }

  const queueEtas: number[] = []
  for (const order of build.queue) {
    offset += getShipBuildTime(order.shipType)
    queueEtas.push(offset)
  }

  return {
    currentEta: build.current ? build.current.cyclesRemaining : null,
    queueEtas,
  }
}

export function enqueueShipyardOrder(
  build: ShipyardBuildState,
  shipType: ShipType,
  paidCost: Resources
): ShipyardBuildState {
  const buildTime = getShipBuildTime(shipType)
  const order: ShipyardPaidOrder = { shipType, paidCost }

  if (build.current == null && build.pendingStart == null) {
    return {
      ...build,
      current: {
        ...order,
        cyclesRemaining: buildTime,
        totalCycles: buildTime,
      },
    }
  }

  return {
    ...build,
    queue: [
      ...build.queue,
      {
        id: nextShipyardOrderId(),
        ...order,
      },
    ],
  }
}

export function cancelQueuedShipyardOrder(
  build: ShipyardBuildState,
  orderId: string
): { build: ShipyardBuildState; cancelled: ShipyardQueuedOrder | null } {
  const index = build.queue.findIndex((entry) => entry.id === orderId)
  if (index < 0) {
    return { build, cancelled: null }
  }
  const cancelled = build.queue[index]
  const queue = [...build.queue]
  queue.splice(index, 1)
  return {
    build: { ...build, queue },
    cancelled,
  }
}

export function tickShipyardBuild(
  build: ShipyardBuildState,
  fleet: Fleet
): { build: ShipyardBuildState; fleet: Fleet; events: GameEvent[] } {
  const events: GameEvent[] = []
  let nextBuild: ShipyardBuildState = {
    current: build.current ? { ...build.current } : null,
    queue: [...build.queue],
    pendingStart: build.pendingStart ? { ...build.pendingStart } : null,
  }
  let nextFleet = { ...fleet }

  if (nextBuild.pendingStart && nextBuild.current == null) {
    const { shipType, paidCost } = nextBuild.pendingStart
    const buildTime = getShipBuildTime(shipType)
    nextBuild.pendingStart = null
    nextBuild.current = {
      shipType,
      paidCost,
      cyclesRemaining: buildTime,
      totalCycles: buildTime,
    }
    events.push(createEvent('info', shipyardBuildStartMessage(shipType)))
  }

  if (!nextBuild.current) {
    return { build: nextBuild, fleet: nextFleet, events }
  }

  const current = nextBuild.current
  current.cyclesRemaining -= 1

  if (current.cyclesRemaining <= 0) {
    nextFleet = {
      ...nextFleet,
      [current.shipType]: nextFleet[current.shipType] + 1,
    }
    events.push(createEvent('success', shipyardBuildCompleteMessage(current.shipType)))
    nextBuild.current = null

    if (nextBuild.queue.length > 0) {
      const [next, ...rest] = nextBuild.queue
      nextBuild.queue = rest
      nextBuild.pendingStart = { shipType: next.shipType, paidCost: next.paidCost }
    }
  } else {
    nextBuild.current = current
  }

  return { build: nextBuild, fleet: nextFleet, events }
}

function isShipType(value: unknown): value is ShipType {
  return typeof value === 'string' && value in SHIP_INFO
}

function normalizePaidOrder(value: unknown): ShipyardPaidOrder | null {
  if (value == null || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (!isShipType(record.shipType)) return null
  const paid = record.paidCost
  if (paid == null || typeof paid !== 'object') return null
  const cost = paid as Record<string, unknown>
  const paidCost: Resources = {
    minerals: typeof cost.minerals === 'number' ? cost.minerals : 0,
    energy: typeof cost.energy === 'number' ? cost.energy : 0,
    food: typeof cost.food === 'number' ? cost.food : 0,
    credits: typeof cost.credits === 'number' ? cost.credits : 0,
    alloys: typeof cost.alloys === 'number' ? cost.alloys : 0,
  }
  return { shipType: record.shipType, paidCost }
}

function normalizeActiveBuild(value: unknown): ShipyardActiveBuild | null {
  const base = normalizePaidOrder(value)
  if (!base || value == null || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const cyclesRemaining = record.cyclesRemaining
  const totalCycles = record.totalCycles
  if (
    typeof cyclesRemaining !== 'number' ||
    !Number.isFinite(cyclesRemaining) ||
    typeof totalCycles !== 'number' ||
    !Number.isFinite(totalCycles)
  ) {
    return null
  }
  return {
    ...base,
    cyclesRemaining: Math.max(0, Math.floor(cyclesRemaining)),
    totalCycles: Math.max(1, Math.floor(totalCycles)),
  }
}

function normalizeQueuedOrder(value: unknown): ShipyardQueuedOrder | null {
  const base = normalizePaidOrder(value)
  if (!base || value == null || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  if (typeof record.id !== 'string' || record.id.length === 0) return null
  return { id: record.id, ...base }
}

export function normalizeShipyardBuild(value: unknown): ShipyardBuildState {
  if (value == null || typeof value !== 'object') {
    return { ...DEFAULT_SHIPYARD_BUILD }
  }
  const record = value as Record<string, unknown>
  const current = record.current != null ? normalizeActiveBuild(record.current) : null
  const pendingStart =
    record.pendingStart != null ? normalizePaidOrder(record.pendingStart) : null
  const queue = Array.isArray(record.queue)
    ? record.queue
        .map(normalizeQueuedOrder)
        .filter((entry): entry is ShipyardQueuedOrder => entry != null)
        .slice(0, SHIPYARD_QUEUE_MAX)
    : []

  return {
    current,
    queue,
    pendingStart,
  }
}