import { test, expect } from '@playwright/test'

test('planet designation selector shows effect summary', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const panel = page.locator('[data-testid="planet-designation"]')
  await expect(panel).toBeVisible({ timeout: 10_000 })

  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as { state?: { resources?: { credits?: number } } }
    if (data.state?.resources) data.state.resources.credits = 500
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
  await expect(panel).toBeVisible({ timeout: 10_000 })

  const select = page.getByTestId('planet-designation-select')
  const effect = page.getByTestId('planet-designation-effect')
  await expect(select).toHaveValue('unassigned')
  await expect(effect).toContainText(/No industrial specialization/i)

  await select.selectOption('forge')
  await expect(select).toHaveValue('forge')
  await expect(effect).toContainText(/Minerals \+25%/)
  await expect(effect).toContainText(/Contentment -4/)
})