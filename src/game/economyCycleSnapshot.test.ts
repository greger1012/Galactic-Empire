import { describe, expect, it, afterEach } from 'vitest'
import { DEFAULT_IMPERIAL_EDICT } from './edicts'
import {
  getEconomyCycleSnapshot,
  resetEconomyCycleSnapshotCacheForTests,
} from './economyCycleSnapshot'
import { makeResources, playerPlanetWithBuildings } from './testFixtures'

describe('getEconomyCycleSnapshot', () => {
  afterEach(() => {
    resetEconomyCycleSnapshotCacheForTests()
  })

  it('reuses the ledger when inputs are referentially identical', () => {
    const planets = [
      playerPlanetWithBuildings([{ type: 'extractionHub', level: 1 }], { id: 'cache-world' }),
    ]
    const researched: string[] = []
    const resources = makeResources({ credits: 100 })

    const first = getEconomyCycleSnapshot(
      planets,
      researched,
      'standard',
      DEFAULT_IMPERIAL_EDICT,
      resources,
      null
    )
    const second = getEconomyCycleSnapshot(
      planets,
      researched,
      'standard',
      DEFAULT_IMPERIAL_EDICT,
      resources,
      null
    )

    expect(second.ledger).toBe(first.ledger)
    expect(second.foundryInputRatio).toBe(first.foundryInputRatio)
  })

  it('rebuilds when the stockpile reference changes', () => {
    const planets = [
      playerPlanetWithBuildings([{ type: 'alloyFoundry', level: 2 }], { id: 'forge-cache' }),
    ]
    const researched: string[] = []
    const stockA = makeResources({ minerals: 5, energy: 5 })
    const stockB = { ...stockA }

    const first = getEconomyCycleSnapshot(
      planets,
      researched,
      'standard',
      DEFAULT_IMPERIAL_EDICT,
      stockA,
      null
    )
    const second = getEconomyCycleSnapshot(
      planets,
      researched,
      'standard',
      DEFAULT_IMPERIAL_EDICT,
      stockB,
      null
    )

    expect(second.ledger).not.toBe(first.ledger)
  })
})