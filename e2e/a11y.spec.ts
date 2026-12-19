import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

async function expectNoSeriousViolations(
  results: Awaited<ReturnType<AxeBuilder['analyze']>>,
  context: string,
) {
  const violations = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  )
  expect(violations, `axe ${context}`).toEqual([])
}

test.describe('accessibility', () => {
  test('main screen passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const results = await new AxeBuilder({ page }).include('.game').analyze()
    await expectNoSeriousViolations(results, 'main screen')
  })

  test('planet panel passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const panel = page.locator('.planet-panel')
    await expect(panel).toBeVisible()

    const results = await new AxeBuilder({ page }).include('.planet-panel').analyze()
    await expectNoSeriousViolations(results, 'planet panel')
  })

  test('fleets roster modal passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    await bar.getByTestId('fleets-roster-open').click()
    const modal = page.getByTestId('fleets-roster-modal')
    await expect(modal).toBeVisible()

    const results = await new AxeBuilder({ page })
      .include('[data-testid="fleets-roster-modal"]')
      .analyze()
    await expectNoSeriousViolations(results, 'fleets roster modal')
  })

  test('worlds roster modal passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    await bar.getByTestId('worlds-roster-open').click()
    const modal = page.getByTestId('worlds-roster-modal')
    await expect(modal).toBeVisible()

    const results = await new AxeBuilder({ page })
      .include('[data-testid="worlds-roster-modal"]')
      .analyze()
    await expectNoSeriousViolations(results, 'worlds roster modal')
  })

  test('battle reports modal passes axe', async ({ page }) => {
    await page.goto('/')
    await dismissTutorial(page)
    await page.evaluate(() => {
      const key = 'galactic-empire-save-v2'
      const raw = localStorage.getItem(key)
      if (!raw) return
      const data = JSON.parse(raw) as { state?: { battleReports?: unknown[] } }
      if (!data.state) return
      data.state.battleReports = [
        {
          id: 'axe-report',
          cycle: 1,
          kind: 'borderRaid',
          locationPlanetId: 'terra-prime',
          locationName: 'Helios Prime',
          attackerLabel: 'Rival',
          defenderLabel: 'Garrison',
          outcome: 'repelled',
          playerFleetBefore: { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
          playerFleetAfter: { scout: 0, frigate: 0, destroyer: 0, carrier: 0, battleship: 0 },
          veterancyXpBefore: 0,
          veterancyXpAfter: 0,
          veterancyRankBefore: 'green',
          veterancyRankAfter: 'green',
        },
      ]
      localStorage.setItem(key, JSON.stringify(data))
    })
    await page.reload()
    await dismissTutorial(page)
    await page.getByTestId('fleet-battle-reports-open').click()
    const modal = page.getByTestId('battle-reports-modal')
    await expect(modal).toBeVisible()
    const results = await new AxeBuilder({ page }).include('[data-testid="battle-reports-modal"]').analyze()
    await expectNoSeriousViolations(results, 'battle reports modal')
  })

  test('quick jump palette passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    await page.keyboard.press('/')
    const palette = page.getByTestId('quick-jump-palette')
    await expect(palette).toBeVisible()

    const results = await new AxeBuilder({ page }).include('[data-testid="quick-jump-palette"]').analyze()
    await expectNoSeriousViolations(results, 'quick jump palette')
  })

  test('imperial ledger modal passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    await bar.getByTestId('imperial-ledger-open').click()
    const modal = page.getByTestId('imperial-ledger-modal')
    await expect(modal).toBeVisible()

    const results = await new AxeBuilder({ page })
      .include('[data-testid="imperial-ledger-modal"]')
      .analyze()
    await expectNoSeriousViolations(results, 'imperial ledger modal')
  })

  test('assault forecast passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    await page.evaluate(() => {
      const key = 'galactic-empire-save-v2'
      const raw = localStorage.getItem(key)
      if (!raw) return
      const data = JSON.parse(raw) as {
        state?: { selectedPlanetId?: string; stellarMapView?: string }
      }
      if (!data.state) return
      data.state.selectedPlanetId = 'kryll-prime'
      data.state.stellarMapView = 'system'
      localStorage.setItem(key, JSON.stringify(data))
    })
    await page.reload()
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const forecast = page.getByTestId('assault-forecast')
    await expect(forecast).toBeVisible({ timeout: 15_000 })

    const results = await new AxeBuilder({ page }).include('[data-testid="assault-forecast"]').analyze()
    await expectNoSeriousViolations(results, 'assault forecast')
  })

  test('merchant guild panel passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const panel = page.getByTestId('merchant-guild-panel')
    await expect(panel).toBeVisible()

    const results = await new AxeBuilder({ page }).include('[data-testid="merchant-guild-panel"]').analyze()
    await expectNoSeriousViolations(results, 'merchant guild panel')
  })

  test('shipyard queue passes axe', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const shipyard = page.getByTestId('void-forge-shipyard')
    await expect(shipyard).toBeVisible()

    const results = await new AxeBuilder({ page }).include('[data-testid="void-forge-shipyard"]').analyze()
    await expectNoSeriousViolations(results, 'shipyard')
  })

  test('keyboard: tab opens and closes imperial ledger with focus return', async ({ page }) => {
    await page.goto('/')
    const bar = page.locator('.resource-bar')
    await expect(bar).toBeVisible({ timeout: 15_000 })
    await dismissTutorial(page)

    const ledgerOpen = bar.getByTestId('imperial-ledger-open')
    await ledgerOpen.focus()
    await expect(ledgerOpen).toBeFocused()

    await page.keyboard.press('Enter')
    const modal = page.getByTestId('imperial-ledger-modal')
    await expect(modal).toBeVisible()

    const closeButton = modal.getByRole('button', { name: 'Close' })
    await expect(closeButton).toBeFocused()

    await page.keyboard.press('Tab')
    const focusStillInModal = await page.evaluate(() => {
      const layer = document.querySelector('[data-testid="imperial-ledger-modal"]')
      return layer?.contains(document.activeElement) ?? false
    })
    expect(focusStillInModal).toBe(true)

    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()
    await expect(ledgerOpen).toBeFocused()
  })
})