import { LORE } from './lore'
import type { TutorialState } from './types'

export type TutorialStepId =
  | 'welcome'
  | 'mandateCycles'
  | 'throneWorld'
  | 'voidArmada'
  | 'stellarCartograph'
  | 'firstMandate'
  | 'ready'

export interface TutorialStep {
  id: TutorialStepId
  title: string
  body: string
  /** Matches `data-tutorial-id` on a panel for spotlight */
  highlight?: string
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  {
    id: 'welcome',
    title: 'Warden of the Iron Sun',
    body:
      `You command the ${LORE.empireDefaultName} from ${LORE.homePlanetName}. ` +
      'This briefing walks the throne-interface in a few minutes. You can replay it anytime from the footer.',
  },
  {
    id: 'mandateCycles',
    title: 'Mandate cycles & resources',
    highlight: 'resource-bar',
    body:
      `Time advances in ${LORE.cycleLabel.toLowerCase()}s while you play. Watch Adamant, Lumin, Sustenance, and Sovereign Marks ` +
      'at the top — buildings on your worlds produce them each cycle. Hover a resource for its meaning.',
  },
  {
    id: 'throneWorld',
    title: 'Develop your throne world',
    highlight: 'planet-panel',
    body:
      'The planetary panel lists structures you can raise or upgrade. Start with a Throne Node (command center) for Noospheric insight, ' +
      'then orbital drydocks when you are ready to expand the void armada. Costs are paid from your imperial stockpile.',
  },
  {
    id: 'voidArmada',
    title: 'Armada & inquiry',
    highlight: 'fleet-research',
    body:
      'Order voidships in the Void Forge panel — each hull assembles over mandate cycles, and up to five keels may wait in the forge queue. ' +
      'Direct Noospheric inquiry in the research panel — insight flows from Throne Node tiers and tech.',
  },
  {
    id: 'stellarCartograph',
    title: 'Stellar Cartograph',
    highlight: 'galaxy-panel',
    body:
      'The Stellar Cartograph spans twelve star systems. Use Galactic chart and Star system views — drag to pan, scroll to zoom. ' +
      'Open Helios Corridor, select a contested world, then issue a Mandate of Conquest when your armada is ready. Clearing a system charts neighboring stars.',
  },
  {
    id: 'firstMandate',
    title: 'First Mandate Briefing',
    highlight: 'mandate-guide',
    body:
      'The checklist below tracks your opening objectives: infrastructure, a voidship order beyond your scouts, your first assault, and research. ' +
      'Forge orders count before the hull joins the armada. Highlighted panels match the current objective.',
  },
  {
    id: 'ready',
    title: 'The mandate is yours',
    body:
      'Rival factions pulse every 15 cycles. Follow Imperial Cartography to secure Helios Corridor, chart hyperlanes, and push into neighboring stars. ' +
      'Begin when you are ready — the First Mandate Briefing and cartography panels guide your next clicks.',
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
