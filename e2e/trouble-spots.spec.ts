import { test, expect } from '@playwright/test'

test('shows map alert badge and trouble spots control for high insurrection', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await page.waitForTimeout(500)
  const targetPlanetId = await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const data = JSON.parse(raw) as {
      state?: {
        planets?: Array<{
          id: string
          owner?: string
          insurrection?: number
          contentment?: number
        }>
      }
    }
    const planets = data.state?.planets ?? []
    const target =
      planets.find((p) => p.owner === 'player' && p.id !== 'terra-prime') ??
      planets.find((p) => p.owner === 'player')
    if (!target || !data.state) return null
    target.insurrection = 85
    target.contentment = 25
    data.state.planets = planets
    localStorage.setItem(key, JSON.stringify(data))
    return target.id
  })
  expect(targetPlanetId).toBeTruthy()

  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const troubleControl = page.getByTestId('trouble-spots-control')
  await expect(troubleControl).toBeVisible({ timeout: 10_000 })
  await expect(troubleControl).toContainText(/Trouble spots: \d+/)

  await troubleControl.click()

  const alertBadge = page.locator('.planet-alert-badge-danger').first()
  await expect(alertBadge).toBeVisible({ timeout: 10_000 })

  await expect(page.getByTestId('planet-insurrection')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('planet-insurrection-value')).toHaveText('85/100')
})