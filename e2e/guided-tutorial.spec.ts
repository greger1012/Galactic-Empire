import { test, expect } from '@playwright/test'
import { dismissTutorial } from './helpers/tutorial'

test('guided tutorial reveals panels step by step and skip restores full UI', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('galactic-empire-save-v2'))
  await page.reload()

  const coach = page.locator('.tutorial-overlay')
  await expect(coach).toBeVisible({ timeout: 15_000 })
  await expect(coach).toContainText(/Step 1 of 7/)
  await expect(page.getByTestId('trade-exchange-panel')).toHaveCount(0)
  await expect(page.getByTestId('merchant-guild-panel')).toHaveCount(0)

  const minerals = page.locator('.resource-bar .resource-item[data-resource="minerals"]')
  await minerals.hover()
  await expect(coach).toContainText(/Step 2 of 7/, { timeout: 10_000 })

  await expect(page.locator('[data-tutorial-id="research-panel"]')).toHaveCount(0)

  await page
    .locator('[data-tutorial-id="planet-panel"] .building-card')
    .filter({ hasText: 'Stratum Excavator' })
    .locator('.btn-upgrade:not([disabled])')
    .click()
  await expect(coach).toContainText(/Step 3 of 7/, { timeout: 10_000 })
  await expect(page.locator('[data-tutorial-id="research-panel"]')).toBeVisible()

  await page
    .locator('[data-tutorial-id="research-panel"] .tech-card:not([disabled])')
    .first()
    .click()
  await expect(coach).toContainText(/Step 4 of 7/, { timeout: 10_000 })
  await expect(page.locator('[data-tutorial-id="fleet-panel"]')).toBeVisible()
  await expect(page.getByTestId('trade-exchange-panel')).toBeVisible()

  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as {
      state: {
        tutorial: { completed: boolean; stepIndex: number }
        resources: Record<string, number>
        planets: Array<{ id: string; buildings: Array<{ type: string; level: number }> }>
      }
    }
    data.state.tutorial = { completed: false, stepIndex: 3 }
    data.state.resources = { minerals: 250, energy: 150, food: 80, credits: 80, alloys: 0 }
    const home = data.state.planets.find((p) => p.id === 'terra-prime')
    if (home && !home.buildings.some((b) => b.type === 'shipyard')) {
      home.buildings.push({ type: 'shipyard', level: 1 })
    }
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await expect(coach).toContainText(/Step 4 of 7/, { timeout: 15_000 })

  await page
    .locator('[data-tutorial-id="fleet-panel"] .ship-card[data-ship-type="scout"] .btn-build:not([disabled])')
    .click()
  await expect(coach).toContainText(/Step 5 of 7/, { timeout: 10_000 })
  await expect(page.locator('[data-tutorial-id="galaxy-panel"]')).toBeVisible()

  await page
    .locator('[data-tutorial-id="galaxy-panel"]')
    .getByRole('button', { name: 'Star system' })
    .click()
  await page.evaluate(() => window.__gameStore?.getState().selectPlanet('kryll-prime'))
  await expect(coach).toContainText(/Step 6 of 7/, { timeout: 10_000 })
  await expect(page.getByTestId('imperial-ledger-open')).toBeVisible()

  await page.getByTestId('imperial-ledger-open').click()
  await expect(page.getByTestId('imperial-ledger-modal')).toBeVisible()
  await page.getByTestId('imperial-ledger-modal').getByRole('button', { name: 'Close' }).click()
  await expect(coach).toContainText(/Step 7 of 7/, { timeout: 10_000 })

  await coach.getByRole('button', { name: 'Take command' }).click()
  await expect(coach).toBeHidden()
  await expect(page.getByTestId('trade-exchange-panel')).toBeVisible()
  await expect(page.getByTestId('merchant-guild-panel')).toBeVisible()
})

test('skip tutorial immediately reveals advanced panels', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('galactic-empire-save-v2'))
  await page.reload()
  await expect(page.locator('.tutorial-overlay')).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)
  await expect(page.getByTestId('merchant-guild-panel')).toBeVisible()
  await expect(page.getByTestId('trade-exchange-panel')).toBeVisible()
})