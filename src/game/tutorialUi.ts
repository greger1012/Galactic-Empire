import type { TutorialState } from './types'
import { getTutorialStep, TUTORIAL_STEPS } from './tutorial'

/** UI regions gated during the opening guided tutorial. */
export type TutorialUiRegion =
  | 'mandate-guide'
  | 'galactic-mandate'
  | 'chronicle-panel'
  | 'galaxy-panel'
  | 'rival-mandate'
  | 'trade-exchange'
  | 'merchant-guild'
  | 'event-log'
  | 'research-panel'
  | 'fleet-panel'
  | 'chronicle-tracker'
  | 'faction-pulse'
  | 'header-policy'
  | 'header-rosters'
  | 'header-ledger'
  | 'header-shortcuts'

const REGION_MIN_STEP: Record<TutorialUiRegion, number> = {
  'research-panel': 2,
  'fleet-panel': 3,
  'trade-exchange': 3,
  'galaxy-panel': 4,
  'event-log': 4,
  'header-ledger': 5,
  'mandate-guide': 6,
  'galactic-mandate': 99,
  'chronicle-panel': 99,
  'rival-mandate': 99,
  'merchant-guild': 99,
  'chronicle-tracker': 99,
  'faction-pulse': 99,
  'header-policy': 99,
  'header-rosters': 99,
  'header-shortcuts': 99,
}

/** Minimum tutorial step index (0-based) before a region may render. */
export function getTutorialRegionMinStep(region: TutorialUiRegion): number {
  return REGION_MIN_STEP[region]
}

export function isTutorialRegionVisible(
  region: TutorialUiRegion,
  tutorial: TutorialState
): boolean {
  if (tutorial.completed) return true
  const minStep = REGION_MIN_STEP[region]
  return tutorial.stepIndex >= minStep
}

export function isTutorialActive(tutorial: TutorialState): boolean {
  return !tutorial.completed
}

export function tutorialProgressLabel(tutorial: TutorialState): string {
  const stepNumber = tutorial.stepIndex + 1
  return `Step ${stepNumber} of ${TUTORIAL_STEPS.length}`
}

export function tutorialCoachTitle(tutorial: TutorialState): string {
  return getTutorialStep(tutorial).title
}