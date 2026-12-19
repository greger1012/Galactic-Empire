import { test, expect } from '@playwright/test'

test('empire tithe selector updates effect summary', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const select = page.getByTestId('tithe-rate-select')
  const effect = page.getByTestId('tithe-rate-effect')
  await expect(select).toBeVisible()
  await expect(effect).toContainText(/Credits: no change/i)

  await select.selectOption('heavy')
  await expect(select).toHaveValue('heavy')
  await expect(effect).toContainText(/\+20%/)
  await expect(effect).toContainText(/Contentment: -8/)
})