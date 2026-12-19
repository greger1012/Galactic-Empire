import { useCallback, useEffect, useRef } from 'react'
import { scrollBehaviorForUser } from '../a11y/prefersReducedMotion'
import {
  TUTORIAL_STEPS,
  getTutorialStep,
} from '../game/tutorial'
import { canAutoAdvanceTutorialStep } from '../game/tutorialProgress'
import { tutorialProgressLabel } from '../game/tutorialUi'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'

function scrollToTutorialTarget(selector: string) {
  const element = document.querySelector(selector)
  if (element instanceof HTMLElement) {
    element.scrollIntoView({ behavior: scrollBehaviorForUser(), block: 'nearest' })
    element.focus({ preventScroll: true })
  }
}

export function TutorialOverlay() {
  const tutorial = useGameStore((s) => s.tutorial)
  const tutorialSession = useGameStore((s) => s.tutorialSession)
  const planets = useGameStore((s) => s.planets)
  const research = useGameStore((s) => s.research)
  const fleet = useGameStore((s) => s.fleet)
  const shipyardBuild = useGameStore((s) => s.shipyardBuild)
  const selectedPlanetId = useGameStore((s) => s.selectedPlanetId)
  const advanceTutorial = useGameStore((s) => s.advanceTutorial)
  const completeTutorial = useGameStore((s) => s.completeTutorial)
  const skipTutorial = useGameStore((s) => s.skipTutorial)
  const markTutorialStockpileViewed = useGameStore((s) => s.markTutorialStockpileViewed)
  const battleActive = useBattleStore((s) => s.battle?.active ?? false)
  const orbitalActive = useBattleStore((s) => s.orbital?.active ?? false)
  const combatOpen = battleActive || orbitalActive
  const coachRef = useRef<HTMLDivElement>(null)

  const step = getTutorialStep(tutorial)
  const isLast = tutorial.stepIndex >= TUTORIAL_STEPS.length - 1
  const scrollTarget = step.scrollTarget ?? (step.highlight ? `[data-tutorial-id="${step.highlight}"]` : null)

  useEffect(() => {
    if (tutorial.completed) return

    document.querySelectorAll('[data-tutorial-id].tutorial-spotlight').forEach((el) => {
      el.classList.remove('tutorial-spotlight')
    })

    if (step.highlight) {
      document
        .querySelector(`[data-tutorial-id="${step.highlight}"]`)
        ?.classList.add('tutorial-spotlight')
    }

    return () => {
      document.querySelectorAll('[data-tutorial-id].tutorial-spotlight').forEach((el) => {
        el.classList.remove('tutorial-spotlight')
      })
    }
  }, [step.highlight, tutorial.completed, tutorial.stepIndex])

  useEffect(() => {
    if (tutorial.completed || combatOpen) return
    const state = useGameStore.getState()
    if (canAutoAdvanceTutorialStep(step.id, state, state.tutorialSession)) {
      advanceTutorial()
    }
  }, [
    tutorial.completed,
    tutorial.stepIndex,
    combatOpen,
    step.id,
    tutorialSession,
    planets,
    research,
    fleet,
    shipyardBuild,
    selectedPlanetId,
    advanceTutorial,
    completeTutorial,
  ])

  useEffect(() => {
    if (tutorial.completed || step.id !== 'stockpile') return
    const bar = document.querySelector('.resource-bar')
    if (!bar) return
    const onEngage = (event: Event) => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('.resource-item')) {
        markTutorialStockpileViewed()
      }
    }
    bar.addEventListener('mouseover', onEngage)
    return () => bar.removeEventListener('mouseover', onEngage)
  }, [tutorial.completed, step.id, markTutorialStockpileViewed])

  useEffect(() => {
    if (tutorial.completed) return
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (!target.closest('.resource-bar .resource-item')) return
      markTutorialStockpileViewed()
    }
    document.addEventListener('focusin', onFocusIn)
    return () => document.removeEventListener('focusin', onFocusIn)
  }, [tutorial.completed, markTutorialStockpileViewed])

  useEffect(() => {
    if (tutorial.completed) return
    coachRef.current?.focus()
  }, [tutorial.completed, tutorial.stepIndex])

  const showMe = useCallback(() => {
    if (scrollTarget) scrollToTutorialTarget(scrollTarget)
  }, [scrollTarget])

  if (tutorial.completed || combatOpen) return null

  return (
    <div
      className={`tutorial-overlay${step.highlight ? ' tutorial-overlay--spotlight' : ''}`}
      role="region"
      aria-label="Warden tutorial"
      aria-live="polite"
    >
      <div
        ref={coachRef}
        className="tutorial-coach panel"
        tabIndex={-1}
        aria-labelledby="tutorial-title"
      >
        <div className="tutorial-dialog-header">
          <span className="tutorial-step-label">{tutorialProgressLabel(tutorial)}</span>
          <button type="button" className="btn btn-ghost btn-compact" onClick={skipTutorial}>
            Skip tutorial
          </button>
        </div>
        <h2 id="tutorial-title">{step.title}</h2>
        <p className="tutorial-body">{step.body}</p>
        <div className="tutorial-actions">
          {scrollTarget && (
            <button type="button" className="btn btn-ghost" onClick={showMe}>
              Show me
            </button>
          )}
          {isLast ? (
            <button type="button" className="btn btn-primary" onClick={completeTutorial}>
              Take command
            </button>
          ) : (
            <span className="tutorial-waiting-hint">Complete this step in the interface to continue.</span>
          )}
        </div>
      </div>
    </div>
  )
}