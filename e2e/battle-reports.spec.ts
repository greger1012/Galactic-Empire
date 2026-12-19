import { test, expect } from '@playwright/test'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('battle report opens after issuing and breaking off an assault', async ({ page }) => {
  await page.goto('/')
  await dismissTutorialIfPresent(page)

  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as {
      state?: {
        fleet?: Record<string, number>
        combatTutorial?: Record<string, boolean>
        selectedPlanetId?: string
        stellarMapView?: string
      }
    }
    if (!data.state) return
    data.state.fleet = {
      scout: 24,
      frigate: 12,
      destroyer: 6,
      carrier: 2,
      battleship: 0,
    }
    data.state.combatTutorial = {
      orbitalDoctrine: true,
      orbitalTactical: true,
      groundAssault: true,
    }
    data.state.selectedPlanetId = 'kryll-prime'
    data.state.stellarMapView = 'system'
    localStorage.setItem(key, JSON.stringify(data))
  })

  await page.reload()
  await dismissTutorialIfPresent(page)

  const assault = page.getByRole('button', { name: /Issue mandate of conquest/i })
  await expect(assault).toBeVisible({ timeout: 15_000 })
  await assault.click()

  const orbitalOverlay = page.locator('.orbital-overlay')
  await expect(orbitalOverlay).toBeVisible({ timeout: 10_000 })
  await orbitalOverlay.getByRole('button', { name: /Break Off Approach/i }).click()

  await expect(orbitalOverlay).toBeHidden({ timeout: 10_000 })

  await page.getByTestId('fleet-battle-reports-open').click()
  const modal = page.getByTestId('battle-reports-modal')
  await expect(modal).toBeVisible()
  await expect(modal.getByTestId('battle-report-detail')).toContainText(/Kryll/i)
  await expect(modal.getByTestId('battle-report-losses-table')).toBeVisible()
})