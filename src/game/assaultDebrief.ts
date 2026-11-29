import { getSurvivalRatio } from '../battle/battleLogic'
import { BIOMES } from '../battle/biomes'
import type { BattleState } from '../battle/types'

export interface AssaultDebriefModel {
  planetName: string
  victory: boolean
  orbitalChronicle?: string
  legionsDeployed: number
  legionsSurvived: number
  survivalPercent: number
  hostileRoster: string
  biomeLabel: string
  isFrontierBoss?: boolean
  durationSeconds: number
}

export function buildAssaultDebrief(battle: BattleState): AssaultDebriefModel {
  const legionsSurvived = battle.units.filter(
    (u) => u.team === 'player' && u.state !== 'dead' && u.state !== 'dying'
  ).length
  const survivalRatio = getSurvivalRatio(battle)
  const biome = BIOMES[battle.planetType]

  return {
    planetName: battle.planetName,
    victory: battle.status === 'victory',
    orbitalChronicle: battle.orbitalChronicle,
    legionsDeployed: battle.initialPlayerCount,
    legionsSurvived,
    survivalPercent: Math.round(survivalRatio * 100),
    hostileRoster: battle.hostileRosterName,
    biomeLabel: biome.name,
    isFrontierBoss: battle.isFrontierBoss,
    durationSeconds: Math.round(battle.elapsed),
  }
}