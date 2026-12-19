import { useEffect } from 'react'
import { TICK_INTERVAL_MS } from '../game/constants'
import { createEvent } from '../game/engine'
import { consumePersistRecoveryMessage } from '../game/mandatePersistStorage'
import { LORE } from '../game/lore'
import { useBattleStore } from '../store/battleStore'
import { useGameStore } from '../store/gameStore'
import { EventLog } from './EventLog'
import { FleetPanel } from './FleetPanel'
import { GalacticMandatePanel } from './GalacticMandatePanel'
import { GalaxyMap } from './GalaxyMap'
import { PlanetPanel } from './PlanetPanel'
import { ChroniclePanel } from './ChroniclePanel'
import { ChronicleTrackerStrip } from './ChronicleTrackerStrip'
import { MandateGuide } from './MandateGuide'
import { ResearchPanel } from './ResearchPanel'
import { FactionPulseIndicator } from './FactionPulseIndicator'
import { RivalMandatePanel } from './RivalMandatePanel'
import { MerchantGuildPanel } from './MerchantGuildPanel'
import { TradeExchangePanel } from './TradeExchangePanel'
import { ResourceBar } from './ResourceBar'
import { BattleOverlay } from './BattleOverlay'
import { OrbitalOverlay } from './OrbitalOverlay'
import { TutorialOverlay } from './TutorialOverlay'
import { TutorialGatedPanel } from './TutorialGatedPanel'
import { KeyboardShortcutsProvider } from './KeyboardShortcutsProvider'

export function Game() {
  const tickCount = useGameStore((s) => s.tickCount)
  const clockPaused = useGameStore((s) => s.paused)
  const gameWon = useGameStore((s) => s.gameWon)
  const victoryKind = useGameStore((s) => s.victoryKind)
  const victoryBannerDismissed = useGameStore((s) => s.victoryBannerDismissed)
  const dismissVictoryBanner = useGameStore((s) => s.dismissVictoryBanner)
  const frontierWave = useGameStore((s) => s.frontier.wave)
  const battleActive = useBattleStore((s) => s.battle?.active ?? false)
  const orbitalActive = useBattleStore((s) => s.orbital?.active ?? false)
  const orbitalTactical = useBattleStore((s) => s.orbital?.phase === 'tactical')
  const invasionPaused = battleActive || orbitalActive || orbitalTactical
  const reopenMandateGuide = useGameStore((s) => s.reopenMandateGuide)
  const mandateDismissed = useGameStore((s) => s.mandateGuide.dismissed)
  const tutorialCompleted = useGameStore((s) => s.tutorial.completed)
  const reopenTutorial = useGameStore((s) => s.reopenTutorial)
  const resetCombatBriefings = useGameStore((s) => s.resetCombatBriefings)

  useEffect(() => {
    const applyRecoveryNotice = () => {
      const recovery = consumePersistRecoveryMessage()
      if (!recovery) return
      useGameStore.setState((state) => ({
        events: [createEvent('warning', recovery), ...state.events].slice(0, 50),
      }))
    }

    if (useGameStore.persist.hasHydrated()) {
      applyRecoveryNotice()
      return
    }

    return useGameStore.persist.onFinishHydration(() => {
      applyRecoveryNotice()
    })
  }, [])

  useEffect(() => {
    if (invasionPaused || clockPaused) return
    const interval = setInterval(() => {
      useGameStore.getState().advanceTick()
    }, TICK_INTERVAL_MS)
    return () => clearInterval(interval)
  }, [clockPaused, invasionPaused])

  return (
    <KeyboardShortcutsProvider>
    <div className="game">
      <div className="stars" />
      <div className="scanlines" />
      <ResourceBar />
      <TutorialGatedPanel region="chronicle-tracker">
        <ChronicleTrackerStrip />
      </TutorialGatedPanel>
      <TutorialGatedPanel region="faction-pulse">
        <FactionPulseIndicator />
      </TutorialGatedPanel>
      {gameWon && !victoryBannerDismissed && (
        <div className="victory-banner">
          <h2>
            ☀️{' '}
            {victoryKind === 'mastery' ? LORE.masteryVictoryTitle : LORE.victoryTitle}
          </h2>
          <p>
            {victoryKind === 'mastery' ? LORE.masteryVictoryMessage : LORE.victoryMessage}
          </p>
          <p className="victory-continue">{LORE.victoryContinueMessage}</p>
          <button type="button" className="btn btn-secondary victory-dismiss" onClick={dismissVictoryBanner}>
            Continue the Endless Mandate
          </button>
        </div>
      )}

      <main className="game-layout">
        <div className="left-column">
          <TutorialGatedPanel region="mandate-guide">
            <MandateGuide />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="galactic-mandate">
            <GalacticMandatePanel />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="chronicle-panel">
            <ChroniclePanel />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="galaxy-panel">
            <GalaxyMap />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="rival-mandate">
            <RivalMandatePanel />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="trade-exchange">
            <TradeExchangePanel />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="merchant-guild">
            <MerchantGuildPanel />
          </TutorialGatedPanel>
          <TutorialGatedPanel region="event-log">
            <EventLog />
          </TutorialGatedPanel>
        </div>
        <div className="right-column">
          <PlanetPanel />
          <div data-tutorial-id="fleet-research" className="fleet-research-stack">
            <FleetPanel />
            <ResearchPanel />
          </div>
        </div>
      </main>

      <footer className="game-footer">
        <p>
          {LORE.cycleLabel} {tickCount}
          {frontierWave > 0 ? ` · Void Frontier ${frontierWave}` : ''} · Rival mandates stir every
          15 cycles · Clear each star system to chart hyperlanes and void frontiers
          {mandateDismissed && (
            <>
              {' '}
              ·{' '}
              <button type="button" className="footer-link" onClick={reopenMandateGuide}>
                Reopen mandate briefing
              </button>
            </>
          )}
          {tutorialCompleted && (
            <>
              {' '}
              ·{' '}
              <button type="button" className="footer-link" onClick={reopenTutorial}>
                Replay warden tutorial
              </button>
            </>
          )}
          {' '}
          ·{' '}
          <button type="button" className="footer-link" onClick={resetCombatBriefings}>
            Replay combat primers
          </button>
        </p>
      </footer>

      <TutorialOverlay />
      <OrbitalOverlay />
      <BattleOverlay />
    </div>
    </KeyboardShortcutsProvider>
  )
}
