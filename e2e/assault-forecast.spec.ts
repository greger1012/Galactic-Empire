import { test, expect } from '@playwright/test'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('assault forecast appears before issuing a mandate assault', async ({ page }) => {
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

  const assault = page.getByRole('button', { name: /Issue mandate of conquest/i })
  await expect(assault).toBeVisible({ timeout: 10_000 })

  const forecast = page.getByTestId('assault-forecast')
  await expect(forecast).toBeVisible({ timeout: 15_000 })
  await expect(forecast).toContainText(/estimated mandate success/i)
  await expect(forecast).toBeVisible()
})