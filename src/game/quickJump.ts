import { GAME_PANEL_SHORTCUTS } from '../keyboard/keyboardShortcuts'
import { scrollBehaviorForUser } from '../a11y/prefersReducedMotion'
import { getPlanetDisplayName } from './names'
import { FOUNDING_SYSTEM_ID } from './starSystems'
import type { Planet, StarSystem } from './types'

export type QuickJumpPlanetTag = 'owned' | 'rival'

export type QuickJumpAction =
  | { type: 'select-planet'; planetId: string }
  | { type: 'select-system'; systemId: string }
  | { type: 'open-imperial-ledger' }
  | { type: 'open-worlds-roster' }
  | { type: 'open-fleets-roster' }
  | { type: 'open-battle-reports' }
  | { type: 'open-shortcuts-help' }
  | { type: 'focus-panel'; digit: string }

export type QuickJumpItemKind = 'planet' | 'system' | 'action'

export interface QuickJumpItem {
  id: string
  kind: QuickJumpItemKind
  label: string
  detail?: string
  tag?: QuickJumpPlanetTag
  searchLabel: string
  searchAliases: string[]
  action: QuickJumpAction
}

export const QUICK_JUMP_TAG_LABELS: Record<QuickJumpPlanetTag, string> = {
  owned: 'Owned',
  rival: 'Rival',
}

const STATIC_ACTIONS: QuickJumpItem[] = [
  {
    id: 'action-imperial-ledger',
    kind: 'action',
    label: 'Imperial Ledger',
    searchLabel: 'Imperial Ledger',
    searchAliases: ['ledger', 'economy', 'stockpile'],
    action: { type: 'open-imperial-ledger' },
  },
  {
    id: 'action-worlds-roster',
    kind: 'action',
    label: 'Empire worlds roster',
    searchLabel: 'Empire worlds roster',
    searchAliases: ['worlds roster', 'worlds', 'w'],
    action: { type: 'open-worlds-roster' },
  },
  {
    id: 'action-fleets-roster',
    kind: 'action',
    label: 'Empire fleets roster',
    searchLabel: 'Empire fleets roster',
    searchAliases: ['fleets roster', 'fleets', 'armada', 'r'],
    action: { type: 'open-fleets-roster' },
  },
  {
    id: 'action-battle-reports',
    kind: 'action',
    label: 'Battle reports',
    searchLabel: 'Battle reports',
    searchAliases: ['battle report', 'after action', 'combat log', 'losses'],
    action: { type: 'open-battle-reports' },
  },
  {
    id: 'action-shortcuts-help',
    kind: 'action',
    label: 'Keyboard shortcuts',
    searchLabel: 'Keyboard shortcuts',
    searchAliases: ['shortcuts', 'help', '?'],
    action: { type: 'open-shortcuts-help' },
  },
  ...GAME_PANEL_SHORTCUTS.map(
    (panel): QuickJumpItem => ({
      id: `action-panel-${panel.digit}`,
      kind: 'action',
      label: panel.label,
      detail: `Panel shortcut ${panel.digit}`,
      searchLabel: panel.label,
      searchAliases: [panel.digit, `panel ${panel.digit}`],
      action: { type: 'focus-panel', digit: panel.digit },
    })
  ),
]

function systemNameFor(systemId: string, starSystems: StarSystem[]): string {
  const system = starSystems.find((entry) => entry.id === systemId)
  return system?.name ?? systemId
}

function planetTag(planet: Planet): QuickJumpPlanetTag {
  return planet.owner === 'player' ? 'owned' : 'rival'
}

export interface BuildQuickJumpCatalogParams {
  planets: Planet[]
  starSystems: StarSystem[]
}

export function buildQuickJumpCatalog(params: BuildQuickJumpCatalogParams): QuickJumpItem[] {
  const chartedIds = new Set(
    params.starSystems.filter((system) => system.charted).map((system) => system.id)
  )

  const planets: QuickJumpItem[] = []
  for (const planet of params.planets) {
    const systemId = planet.systemId ?? FOUNDING_SYSTEM_ID
    if (!chartedIds.has(systemId)) continue
    const name = getPlanetDisplayName(planet.id, planet.name)
    const systemName = systemNameFor(systemId, params.starSystems)
    planets.push({
      id: `planet-${planet.id}`,
      kind: 'planet',
      label: name,
      detail: systemName,
      tag: planetTag(planet),
      searchLabel: name,
      searchAliases: [systemName, planet.id],
      action: { type: 'select-planet', planetId: planet.id },
    })
  }
  planets.sort((a, b) => a.label.localeCompare(b.label))

  const systems: QuickJumpItem[] = params.starSystems
    .filter((system) => system.charted)
    .map((system) => ({
      id: `system-${system.id}`,
      kind: 'system',
      label: system.name,
      detail: system.starLabel,
      searchLabel: system.name,
      searchAliases: [system.starLabel, system.id, 'star system'],
      action: { type: 'select-system', systemId: system.id },
    }))
  systems.sort((a, b) => a.label.localeCompare(b.label))

  return [...planets, ...systems, ...STATIC_ACTIONS]
}

/** Lower rank scores match earlier (0 = best). */
export function quickJumpMatchRank(item: QuickJumpItem, query: string): number | null {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return 0

  const primary = item.searchLabel.toLocaleLowerCase()
  if (primary.startsWith(normalized)) return 0

  for (const alias of item.searchAliases) {
    if (alias.toLocaleLowerCase().startsWith(normalized)) return 1
  }

  if (primary.includes(normalized)) return 2

  for (const alias of item.searchAliases) {
    if (alias.toLocaleLowerCase().includes(normalized)) return 3
  }

  return null
}

export function rankQuickJumpItems(items: QuickJumpItem[], query: string): QuickJumpItem[] {
  const normalized = query.trim().toLocaleLowerCase()
  if (!normalized) return items

  const ranked = items
    .map((item, index) => {
      const rank = quickJumpMatchRank(item, normalized)
      return rank == null ? null : { item, rank, index }
    })
    .filter((entry): entry is { item: QuickJumpItem; rank: number; index: number } => entry != null)

  ranked.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank
    const labelCmp = a.item.label.localeCompare(b.item.label)
    if (labelCmp !== 0) return labelCmp
    return a.index - b.index
  })

  return ranked.map((entry) => entry.item)
}

export interface QuickJumpActionHooks {
  selectPlanet: (planetId: string) => void
  selectStarSystem: (systemId: string) => void
  openImperialLedger: () => void
  openWorldsRoster: () => void
  openFleetsRoster: () => void
  openBattleReports: () => void
  openShortcuts: () => void
  scrollToPanelDigit: (digit: string) => void
}

function scrollToSelector(selector: string): void {
  if (typeof document === 'undefined') return
  const element = document.querySelector(selector)
  if (element instanceof HTMLElement) {
    element.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'start' })
  }
}

export function runQuickJumpAction(action: QuickJumpAction, hooks: QuickJumpActionHooks): void {
  switch (action.type) {
    case 'select-planet':
      hooks.selectPlanet(action.planetId)
      scrollToSelector('[data-tutorial-id="planet-panel"]')
      return
    case 'select-system':
      hooks.selectStarSystem(action.systemId)
      scrollToSelector('[data-tutorial-id="galaxy-panel"]')
      return
    case 'open-imperial-ledger':
      hooks.openImperialLedger()
      return
    case 'open-worlds-roster':
      hooks.openWorldsRoster()
      return
    case 'open-fleets-roster':
      hooks.openFleetsRoster()
      return
    case 'open-battle-reports':
      hooks.openBattleReports()
      return
    case 'open-shortcuts-help':
      hooks.openShortcuts()
      return
    case 'focus-panel':
      hooks.scrollToPanelDigit(action.digit)
      return
    default:
      return
  }
}