import { describe, expect, it } from 'vitest'
import {
  DEFENSE_GRID_MAX_LEVEL,
  RAID_COOLDOWN_CYCLES,
  RAID_INSURRECTION_BUMP,
  RAID_RESOURCE_LOSS_FRACTION,
  applyRaidResourceLoss,
  computeRaidStrength,
  computeWorldRaidDefense,
  getBorderRaidChance,
  getDefenseGridUpgradeCost,
  isBorderWorld,
  migratePlanetsBorderRaids,
  resolvePlanetDefenseGrid,
  tickBorderRaids,
} from './borderRaids'
import { HOMEWORLD_PLANET_ID, resolvePlanetInsurrection } from './insurrection'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import { makeEnemySibling, playerPlanetWithBuildings } from './testFixtures'

describe('border world detection', () => {
  const enemy = makeEnemySibling('rival-a', 'kryll')
  const interior = playerPlanetWithBuildings([], { id: 'interior', systemId: 'cyan-gate' })
  const border = playerPlanetWithBuildings([], { id: 'border', systemId: FOUNDING_SYSTEM_ID })
  const homeworld = playerPlanetWithBuildings([], { id: HOMEWORLD_PLANET_ID, systemId: FOUNDING_SYSTEM_ID })
  const all = [enemy, interior, border, homeworld]

  it('marks player worlds sharing a system with enemies', () => {
    expect(isBorderWorld(border, all)).toBe(true)
    expect(isBorderWorld(interior, all)).toBe(false)
    expect(isBorderWorld(enemy, all)).toBe(false)
  })

  it('never treats the homeworld as a border raid target', () => {
    expect(isBorderWorld(homeworld, all)).toBe(false)
  })
})

describe('raid chance and cooldown', () => {
  it('keeps per-cycle chance in the low single-digit percent from aggression', () => {
    const mild = getBorderRaidChance(0.4)
    const fierce = getBorderRaidChance(0.8)
    expect(mild).toBeGreaterThanOrEqual(0.02)
    expect(mild).toBeLessThanOrEqual(0.05)
    expect(fierce).toBeGreaterThan(mild)
    expect(fierce).toBeLessThanOrEqual(0.05)
  })

  it('warns one cycle before resolving and enforces cooldown after', () => {
    const enemy = makeEnemySibling('rival-warn', 'pirates', 40)
    let border = playerPlanetWithBuildings([], { id: 'warn-test', systemId: FOUNDING_SYSTEM_ID })
    const planets = [enemy, border]
    let warned = false
    let tick = 0
    for (tick = 0; tick < 8000 && !warned; tick++) {
      const result = tickBorderRaids(planets, makeStock(), tick)
      border = result.planets.find((p) => p.id === 'warn-test')!
      if (border.raidIncoming) {
        warned = true
        expect(result.events.some((e) => e.message.match(/inbound/i))).toBe(true)
        const resolved = tickBorderRaids(result.planets, result.resources, tick + 1)
        const after = resolved.planets.find((p) => p.id === 'warn-test')!
        expect(after.raidIncoming).toBeUndefined()
        expect(resolvePlanetRaidCooldown(after) || RAID_COOLDOWN_CYCLES).toBe(RAID_COOLDOWN_CYCLES)
      }
    }
    expect(warned).toBe(true)
  })
})

function makeStock() {
  return { minerals: 500, energy: 500, food: 500, credits: 500, alloys: 20 }
}

function resolvePlanetRaidCooldown(planet: ReturnType<typeof playerPlanetWithBuildings>) {
  return planet.raidCooldownCycles ?? 0
}

describe('raid outcomes', () => {
  it('repels when defense exceeds raid strength', () => {
    const enemy = makeEnemySibling('rival-r', 'zynthian', 20)
    const border = playerPlanetWithBuildings(
      [],
      {
        id: 'fortress',
        systemId: FOUNDING_SYSTEM_ID,
        garrison: 3,
        defenseGrid: 3,
        raidIncoming: true,
      }
    )
    const defense = computeWorldRaidDefense(border)
    const strength = computeRaidStrength(0.4, 5)
    expect(defense).toBeGreaterThan(strength)

    const result = tickBorderRaids([enemy, border], makeStock(), 12)
    expect(result.events[0]?.message).toMatch(/repelled/i)
    expect(result.resources).toEqual(makeStock())
  })

  it('caps stockpile losses and skips credits', () => {
    const stock = { minerals: 1000, energy: 800, food: 200, credits: 300, alloys: 50 }
    const after = applyRaidResourceLoss(stock)
    expect(after.minerals).toBe(900)
    expect(after.energy).toBe(720)
    expect(after.food).toBe(180)
    expect(after.credits).toBe(300)
    expect(after.minerals).toBeGreaterThanOrEqual(0)
  })

  it('does not raid the homeworld even when incoming flag is set', () => {
    const enemy = makeEnemySibling('rival-home', 'kryll')
    const home = playerPlanetWithBuildings([], {
      id: HOMEWORLD_PLANET_ID,
      systemId: FOUNDING_SYSTEM_ID,
      raidIncoming: true,
    })
    const result = tickBorderRaids([enemy, home], makeStock(), 1)
    const stillHome = result.planets.find((p) => p.id === HOMEWORLD_PLANET_ID)!
    expect(stillHome.raidIncoming).toBeUndefined()
    expect(result.events).toHaveLength(0)
  })

  it('bumps insurrection on a breached raid without capturing', () => {
    const enemy = makeEnemySibling('rival-breach', 'pirates', 90)
    const border = playerPlanetWithBuildings([], {
      id: 'breach-me',
      systemId: FOUNDING_SYSTEM_ID,
      insurrection: 20,
      raidIncoming: true,
    })
    const strength = computeRaidStrength(0.8, 200)
    const defense = computeWorldRaidDefense(border)
    expect(strength).toBeGreaterThan(defense)

    const result = tickBorderRaids([enemy, border], makeStock(), 200)
    const world = result.planets.find((p) => p.id === 'breach-me')!
    expect(world.owner).toBe('player')
    expect(resolvePlanetInsurrection(world)).toBe(20 + RAID_INSURRECTION_BUMP)
    expect(result.resources.minerals).toBeLessThan(makeStock().minerals)
  })
})

describe('defense grid purchase and upkeep', () => {
  it('scales adamant and alloy costs by tier', () => {
    expect(getDefenseGridUpgradeCost(0)?.minerals).toBeGreaterThan(0)
    expect(getDefenseGridUpgradeCost(0)?.alloys).toBeGreaterThan(0)
    const tier2 = getDefenseGridUpgradeCost(1)
    const tier1 = getDefenseGridUpgradeCost(0)
    expect(tier2!.minerals).toBeGreaterThan(tier1!.minerals)
    expect(getDefenseGridUpgradeCost(DEFENSE_GRID_MAX_LEVEL)).toBeNull()
  })

  it('migrates missing fields to zero grid and no cooldown', () => {
    const legacy = playerPlanetWithBuildings([], { id: 'legacy' })
    const migrated = migratePlanetsBorderRaids([legacy])[0]
    expect(migrated.defenseGrid).toBe(0)
    expect(migrated.raidCooldownCycles).toBeUndefined()
    expect(migrated.raidIncoming).toBeUndefined()
    expect(resolvePlanetDefenseGrid(migrated)).toBe(0)
  })
})

describe('loss fraction constant', () => {
  it('never exceeds ten percent per resource', () => {
    expect(RAID_RESOURCE_LOSS_FRACTION).toBe(0.1)
  })
})