import { test, expect } from '@playwright/test'

test('raises a garrison from the planet panel and shows the insurrection meter', async ({ page }) => {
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

  const section = page.getByTestId('planet-insurrection')
  await expect(section).toBeVisible({ timeout: 10_000 })
  await expect(page.getByTestId('planet-insurrection-value')).toHaveText(/\d+\/100/)
  await expect(section.getByRole('meter')).toBeVisible()

  const garrison = page.getByTestId('planet-garrison')
  await expect(garrison).toContainText('Garrison 0/3')

  const raise = page.getByTestId('garrison-raise')
  await expect(raise).toBeEnabled()
  await raise.click()

  await expect(garrison).toContainText('Garrison 1/3')
  await expect(garrison).toContainText(/Upkeep ⚜️2\/cycle/)
})
