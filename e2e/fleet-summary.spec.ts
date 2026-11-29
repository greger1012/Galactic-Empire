import { test, expect } from '@playwright/test'

test('fleet panel strength summary reflects starting armada', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip' }).click()
    await expect(tutorial).toBeHidden()
  }

  const summary = page.getByTestId('fleet-strength-summary')
  await expect(summary).toBeVisible()
  await expect(summary).toContainText('Armadas: 1')
  await expect(summary).toContainText('Voidships Commissioned: 2')
  await expect(summary).toContainText('Armada Strength: 10')
  await expect(summary).toContainText('2 Spectre Corvettes')
})