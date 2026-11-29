import { SHIP_INFO } from './constants'
import { getFleetPower, getTotalShips } from './engine'
import { formatReadableResourceNumber } from './readableResourceNumber'
import type { TechModifiers } from './research'
import type { Fleet, ShipType } from './types'

const SHIP_TYPE_ORDER: ShipType[] = ['scout', 'frigate', 'destroyer', 'carrier']

export interface FleetShipTypeCount {
  shipType: ShipType
  name: string
  count: number
  label: string
}

export interface FleetSummary {
  isEmpty: boolean
  fleetCount: number
  totalShips: number
  totalPower: number
  totalPowerFormatted: string
  shipTypeCounts: FleetShipTypeCount[]
  breakdownText: string
}

export function formatShipTypeCountLabel(name: string, count: number): string {
  if (count === 1) {
    return `1 ${name}`
  }
  const plural = name.endsWith('s') ? `${name}es` : `${name}s`
  return `${count} ${plural}`
}

export function getFleetSummary(fleet: Fleet, mods: TechModifiers): FleetSummary {
  const totalShips = getTotalShips(fleet)
  const totalPower = getFleetPower(fleet, mods)
  const isEmpty = totalShips === 0
  const fleetCount = isEmpty ? 0 : 1

  const shipTypeCounts: FleetShipTypeCount[] = []
  for (const shipType of SHIP_TYPE_ORDER) {
    const count = fleet[shipType]
    if (count <= 0) continue
    const name = SHIP_INFO[shipType].name
    shipTypeCounts.push({
      shipType,
      name,
      count,
      label: formatShipTypeCountLabel(name, count),
    })
  }

  const breakdownText = shipTypeCounts.map((entry) => entry.label).join(', ')

  return {
    isEmpty,
    fleetCount,
    totalShips,
    totalPower,
    totalPowerFormatted: formatReadableResourceNumber(totalPower),
    shipTypeCounts,
    breakdownText,
  }
}