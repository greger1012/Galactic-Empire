import { LORE } from './lore'
import type { TutorialState } from './types'

export type TutorialStepId =
  | 'stockpile'
  | 'developWorld'
  | 'beginInquiry'
  | 'commissionHull'
  | 'chartStars'
  | 'imperialLedger'
  | 'takeCommand'

export interface TutorialStep {
  id: TutorialStepId
  title: string
  body: string
  /** Matches `data-tutorial-id` on a panel for spotlight */
  highlight?: string
  /** CSS selector for "Show me" scroll target; defaults to highlight */
  scrollTarget?: string
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'stockpile',
    title: 'Read your stockpile',
    highlight: 'resource-bar',
    body:
      `Mandate cycles advance while you command. Scan Adamant, Lumin, Sustenance, and Sovereign Marks along the top — ` +
      'throne worlds feed the treasury each cycle. Focus any resource chip to continue.',
  },
  {
    id: 'developWorld',
    title: 'Strengthen your throne world',
    highlight: 'planet-panel',
    body:
      `On ${LORE.homePlanetName}, raise or upgrade a production structure — a Throne Node opens Noospheric inquiry, ` +
      'orbital drydocks commission hulls. Pick one upgrade below when costs allow.',
  },
  {
    id: 'beginInquiry',
    title: 'Open a research discipline',
    highlight: 'research-panel',
    scrollTarget: '[data-tutorial-id="research-panel"]',
    body:
      'Direct Noospheric inquiry toward any tier-one discipline. Insight accrues each cycle once a project is active.',
  },
  {
    id: 'commissionHull',
    title: 'Queue a voidship',
    highlight: 'fleet-panel',
    scrollTarget: '[data-tutorial-id="fleet-panel"]',
    body:
      'In the Void Forge, commission a hull beyond your starting Spectre Corvettes. Keels may queue while others assemble.',
  },
  {
    id: 'chartStars',
    title: 'Study a neighboring world',
    highlight: 'galaxy-panel',
    body:
      'Open the Stellar Cartograph and select a world that is not your throne — drag to pan, scroll to zoom. ' +
      'You need only inspect a neighbor for now.',
  },
  {
    id: 'imperialLedger',
    title: 'Review the Imperial Ledger',
    highlight: 'resource-bar',
    scrollTarget: '[data-testid="imperial-ledger-open"]',
    body:
      'Open the Imperial Ledger from the header to see cycle flows, tithe pressure, and treasury posture — the economy obeys these ledgers.',
  },
  {
    id: 'takeCommand',
    title: 'The mandate is yours',
    body:
      'The First Mandate Briefing tracks longer objectives. Rival mandates stir every fifteen cycles — chart Helios Corridor, ' +
      'then press Take command when you are ready for the full throne interface.',
  },
]

export const DEFAULT_TUTORIAL: TutorialState = {
  completed: false,
  stepIndex: 0,
}

export function getTutorialStep(state: TutorialState): TutorialStep {
  const index = Math.min(Math.max(0, state.stepIndex), TUTORIAL_STEPS.length - 1)
  return TUTORIAL_STEPS[index]
}

export function shouldPauseTicksForTutorial(state: TutorialState): boolean {
  return !state.completed
}