import { test, expect } from '@playwright/test'

test('home world can start a great work and show progress', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as { state?: { resources?: Record<string, number> } }
    if (data.state?.resources) {
      data.state.resources.minerals = 500
      data.state.resources.energy = 500
      data.state.resources.credits = 500
    }
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const section = page.getByTestId('planet-great-works')
  await expect(section).toBeVisible({ timeout: 10_000 })

  const start = page.getByTestId('great-work-start-orbital-foundry')
  await expect(start).toBeEnabled()
  await start.click()

  await expect(page.getByTestId('planet-great-work-progress')).toBeVisible()
  await expect(section).toContainText(/Orbital Foundry/i)
  await expect(section).toContainText(/cycle/i)
})