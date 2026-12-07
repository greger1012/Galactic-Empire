import { describe, expect, it } from 'vitest'
import { getFleetPower } from './engine'
import { createInitialState } from './initialState'
import { getTechModifiers } from './research'
import { DEFAULT_SHIPYARD_BUILD, enqueueShipyardOrder } from './shipyardQueue'
import { EMPTY_FLEET, makeFleet, makeResources } from './testFixtures'
import {
  IMPERIAL_ARMADA_FLEET_ID,
  buildFleetsRoster,
  resolveFleetsRosterStatus,
  sortFleetsRosterRows,
  sumFleetsRosterTotals,
} from './fleetsRoster'

describe('buildFleetsRoster', () => {
  const initial = createInitialState()
  const mods = getTechModifiers([])

  it('returns empty rows when there are no ships and no forge orders', () => {
    const { rows, totals } = buildFleetsRoster({
      fleet: EMPTY_FLEET,
      planets: initial.planets,
      starSystems: initial.starSystems,
      mods,
      fleetBattleDoctrine: initial.fleetBattleDoctrine,
      fleetBattleXp: initial.fleetBattleXp,
      shipyardBuild: DEFAULT_SHIPYARD_BUILD,
      selectedPlanetId: initial.selectedPlanetId,
    })
    expect(rows).toHaveLength(0)
    expect(totals).toEqual({ fleetCount: 0, totalShips: 0, totalStrength: 0 })
  })

  it('includes the imperial armada when hulls are commissioned', () => {
    const fleet = makeFleet({ scout: 2, frigate: 1 })
    const { rows, totals } = buildFleetsRoster({
      fleet,
      planets: initial.planets,
      starSystems: initial.starSystems,
      mods,
      fleetBattleDoctrine: initial.fleetBattleDoctrine,
      fleetBattleXp: initial.fleetBattleXp,
      shipyardBuild: initial.shipyardBuild,
      selectedPlanetId: initial.selectedPlanetId,
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.fleetId).toBe(IMPERIAL_ARMADA_FLEET_ID)
    expect(rows[0]!.totalShips).toBe(3)
    expect(rows[0]!.totalStrength).toBe(getFleetPower(fleet, mods))
    expect(rows[0]!.status.kind).toBe('idle')
    expect(totals.totalShips).toBe(3)
    expect(totals.totalStrength).toBe(rows[0]!.totalStrength)
  })

  it('reports in-build-queue when the forge is busy but the armada is empty', () => {
    const shipyardBuild = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', makeResources())
    const { rows } = buildFleetsRoster({
      fleet: EMPTY_FLEET,
      planets: initial.planets,
      starSystems: initial.starSystems,
      mods,
      fleetBattleDoctrine: initial.fleetBattleDoctrine,
      fleetBattleXp: initial.fleetBattleXp,
      shipyardBuild,
      selectedPlanetId: initial.selectedPlanetId,
    })
    expect(rows).toHaveLength(1)
    expect(rows[0]!.totalShips).toBe(0)
    expect(rows[0]!.status.kind).toBe('in-build-queue')
    expect(rows[0]!.status.etaCycles).not.toBeUndefined()
  })

  it('reports in-battle when combat context is provided', () => {
    const enemy = initial.planets.find((planet) => planet.owner === 'enemy')!
    const fleet = makeFleet({ destroyer: 2 })
    const { rows } = buildFleetsRoster({
      fleet,
      planets: initial.planets,
      starSystems: initial.starSystems,
      mods,
      fleetBattleDoctrine: initial.fleetBattleDoctrine,
      fleetBattleXp: initial.fleetBattleXp,
      shipyardBuild: initial.shipyardBuild,
      selectedPlanetId: initial.selectedPlanetId,
      combat: {
        assaultPlanetId: enemy.id,
        assaultPlanetName: enemy.name,
      },
    })
    expect(rows[0]!.status.kind).toBe('in-battle')
    expect(rows[0]!.locationPlanetId).toBe(enemy.id)
    expect(rows[0]!.status.label).toContain(enemy.name)
  })
})

describe('sortFleetsRosterRows', () => {
  const initial = createInitialState()
  const rowA = buildFleetsRoster({
    fleet: makeFleet({ scout: 4 }),
    planets: initial.planets,
    starSystems: initial.starSystems,
    fleetBattleDoctrine: initial.fleetBattleDoctrine,
    fleetBattleXp: 0,
    shipyardBuild: initial.shipyardBuild,
    selectedPlanetId: initial.selectedPlanetId,
  }).rows[0]!

  it('sorts by ship count descending', () => {
    const rowB = { ...rowA, totalShips: 2, totalStrength: 10 }
    const rowC = { ...rowA, fleetId: 'other-fleet', totalShips: 8, totalStrength: 40 }
    const sorted = sortFleetsRosterRows([rowA, rowB, rowC], 'ships', 'desc')
    expect(sorted.map((row) => row.totalShips)).toEqual([8, 4, 2])
  })

  it('keeps stable order for equal keys', () => {
    const rowB = { ...rowA, fleetId: 'fleet-b', totalShips: rowA.totalShips }
    const sorted = sortFleetsRosterRows([rowA, rowB], 'ships', 'asc')
    expect(sorted.map((row) => row.fleetId)).toEqual([rowA.fleetId, 'fleet-b'])
  })
})

describe('sumFleetsRosterTotals', () => {
  it('aggregates fleet counts and strength', () => {
    const initial = createInitialState()
    const { rows } = buildFleetsRoster({
      fleet: makeFleet({ scout: 2, carrier: 1 }),
      planets: initial.planets,
      starSystems: initial.starSystems,
      fleetBattleDoctrine: initial.fleetBattleDoctrine,
      fleetBattleXp: 0,
      shipyardBuild: initial.shipyardBuild,
      selectedPlanetId: initial.selectedPlanetId,
    })
    expect(sumFleetsRosterTotals(rows)).toEqual({
      fleetCount: 1,
      totalShips: rows[0]!.totalShips,
      totalStrength: rows[0]!.totalStrength,
    })
  })
})

describe('resolveFleetsRosterStatus', () => {
  it('prefers in-battle over build queue', () => {
    const shipyardBuild = enqueueShipyardOrder(DEFAULT_SHIPYARD_BUILD, 'scout', makeResources())
    const status = resolveFleetsRosterStatus(0, shipyardBuild, {
      assaultPlanetId: 'x',
      assaultPlanetName: 'Test World',
    })
    expect(status.kind).toBe('in-battle')
  })
})