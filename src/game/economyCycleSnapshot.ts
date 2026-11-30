import { DEFAULT_IMPERIAL_EDICT, type ImperialEdict } from './edicts'
import { buildEconomyLedger, type EconomyLedger } from './economyLedger'
import { getTechModifiers } from './research'
import type { TitheRate } from './tithe'
import type { TreasuryActiveLoan } from './treasuryLoans'
import type { Planet, ProductionRates, Resources } from './types'

export interface EconomyCycleSnapshot {
  ledger: EconomyLedger
  net: ProductionRates
  foundryInputRatio: number
}

type SnapshotCacheKey = {
  planets: Planet[]
  researched: string[]
  titheRate: TitheRate
  imperialEdict: ImperialEdict | undefined
  resources: Resources
  treasuryLoan: TreasuryActiveLoan | null | undefined
}

let snapshotCache: {
  key: SnapshotCacheKey
  snapshot: EconomyCycleSnapshot
} | null = null

function cacheHit(key: SnapshotCacheKey): boolean {
  if (!snapshotCache) return false
  const cached = snapshotCache.key
  return (
    cached.planets === key.planets &&
    cached.researched === key.researched &&
    cached.titheRate === key.titheRate &&
    cached.imperialEdict === key.imperialEdict &&
    cached.resources === key.resources &&
    cached.treasuryLoan === key.treasuryLoan
  )
}

/** Builds (or reuses) the mandate-cycle ledger for identical inputs within a render pass. */
export function getEconomyCycleSnapshot(
  planets: Planet[],
  researched: string[],
  titheRate: TitheRate,
  imperialEdict: ImperialEdict | undefined,
  resources: Resources,
  treasuryLoan: TreasuryActiveLoan | null | undefined
): EconomyCycleSnapshot {
  const key: SnapshotCacheKey = {
    planets,
    researched,
    titheRate,
    imperialEdict,
    resources,
    treasuryLoan,
  }
  if (cacheHit(key)) {
    return snapshotCache!.snapshot
  }

  const mods = getTechModifiers(researched)
  const edict = imperialEdict ?? DEFAULT_IMPERIAL_EDICT
  const ledger = buildEconomyLedger(planets, mods, titheRate, edict, resources, treasuryLoan)
  const snapshot: EconomyCycleSnapshot = {
    ledger,
    net: ledger.cycle.net,
    foundryInputRatio: ledger.foundryInputRatio,
  }
  snapshotCache = { key, snapshot }
  return snapshot
}

/** Test-only — clears the module render cache. */
export function resetEconomyCycleSnapshotCacheForTests(): void {
  snapshotCache = null
}