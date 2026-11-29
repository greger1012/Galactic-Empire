import { MASTERY_MANDATE_COUNT, getChronicleMandateViews } from './chronicleMandates'
import {
  getFrontierChronicleViews,
  isFrontierChronicleUnlocked,
} from './frontierChronicles'
import type { GameState } from './types'

export interface ChronicleGoalPreview {
  id: string
  title: string
  icon: string
  current: number
  target: number
  percent: number
}

export interface ChronicleTrackerSnapshot {
  masteryFulfilled: number
  masteryRequired: number
  masteryVictory: boolean
  nextMastery: ChronicleGoalPreview | null
  frontierUnlocked: boolean
  frontierFulfilled: number
  frontierTotal: number
  nextFrontier: ChronicleGoalPreview | null
}

function pickNextIncomplete(
  items: { id: string; title: string; icon: string; current: number; target: number; percent: number; done: boolean }[]
): ChronicleGoalPreview | null {
  const incomplete = items.filter((i) => !i.done)
  if (incomplete.length === 0) return null
  const sorted = [...incomplete].sort((a, b) => b.percent - a.percent)
  const best = sorted[0]
  return {
    id: best.id,
    title: best.title,
    icon: best.icon,
    current: best.current,
    target: best.target,
    percent: best.percent,
  }
}

export function getChronicleTrackerSnapshot(state: GameState): ChronicleTrackerSnapshot {
  const masteryViews = getChronicleMandateViews(state)
  const fulfilledMastery = masteryViews.filter((v) => v.done).length
  const frontierUnlocked = isFrontierChronicleUnlocked(state)
  const frontierViews = frontierUnlocked ? getFrontierChronicleViews(state) : []

  return {
    masteryFulfilled: Math.min(fulfilledMastery, MASTERY_MANDATE_COUNT),
    masteryRequired: MASTERY_MANDATE_COUNT,
    masteryVictory: state.victoryKind === 'mastery' || fulfilledMastery >= MASTERY_MANDATE_COUNT,
    nextMastery: pickNextIncomplete(masteryViews),
    frontierUnlocked,
    frontierFulfilled: frontierViews.filter((v) => v.done).length,
    frontierTotal: frontierViews.length,
    nextFrontier: frontierUnlocked ? pickNextIncomplete(frontierViews) : null,
  }
}