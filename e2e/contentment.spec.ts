import { test, expect } from '@playwright/test'

test('shows populace contentment on the selected throne world', async ({ page }) => {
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
  const contentment = panel.getByTestId('planet-contentment')
  await expect(contentment).toBeVisible()
  await expect(contentment).toContainText(/Populace contentment/i)
  await expect(contentment).toContainText(/\d+\/100/)

  const breakdown = panel.getByTestId('planet-contentment-breakdown')
  await expect(breakdown).toBeVisible()
  await breakdown.locator('summary').click()
  await expect(breakdown.getByTestId('contentment-breakdown-subtotal-target-total')).toBeVisible()
  await expect(breakdown.getByTestId('contentment-breakdown-trend')).toBeVisible()
})