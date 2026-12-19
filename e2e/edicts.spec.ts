import { test, expect } from '@playwright/test'

test('imperial edict selector shows active policy', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const sellMinerals = page.getByTestId('trade-sell-minerals-50')
  await expect(sellMinerals).toBeEnabled()
  await sellMinerals.click()
  await sellMinerals.click()

  const select = page.getByTestId('imperial-edict-select')
  const effect = page.getByTestId('imperial-edict-effect')
  await expect(select).toBeVisible()
  await expect(select).toHaveValue('none')

  await select.selectOption('martial-law')
  await expect(select).toHaveValue('martial-law')
  await expect(effect).toContainText(/Contentment floor 25/i)
  await expect(page.getByTestId('imperial-edict-active')).toContainText(/Martial Law/i)
})