import { test, expect } from '@playwright/test'

test('starting research shows active progress bar', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const panel = page.locator('.research-panel')
  await expect(panel).toBeVisible()
  await panel
    .locator('button.tech-card:not(.locked)')
    .filter({ hasText: 'Deep Strata Boring' })
    .click()

  const progress = panel.getByRole('progressbar')
  await expect(progress).toBeVisible()
  await expect(panel.locator('.research-meta')).toContainText(/~\d+ cycles? left/)
})