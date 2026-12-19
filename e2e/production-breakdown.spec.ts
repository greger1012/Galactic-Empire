import { test, expect } from '@playwright/test'

test('production breakdown expands on the homeworld', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const panel = page.locator('.planet-panel')
  await expect(panel).toBeVisible()

  const breakdown = panel.getByTestId('planet-production-breakdown')
  await expect(breakdown).toBeVisible()

  const summary = breakdown.locator('summary')
  await summary.click()

  const rows = breakdown.locator('.planet-production-row')
  await expect(rows.first()).toBeVisible()
  await expect(breakdown.getByText('Net per cycle')).toBeVisible()
})