import type { ReactNode } from 'react'
import { isTutorialRegionVisible, type TutorialUiRegion } from '../game/tutorialUi'
import { useGameStore } from '../store/gameStore'

export function TutorialGatedPanel({
  region,
  children,
}: {
  region: TutorialUiRegion
  children: ReactNode
}) {
  const tutorial = useGameStore((s) => s.tutorial)
  if (!isTutorialRegionVisible(region, tutorial)) return null
  return children
}