import { test, expect } from '@playwright/test'

test('imperial ledger shows home world and empire totals', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip' }).click()
    await expect(tutorial).toBeHidden()
  }

  await bar.getByTestId('imperial-ledger-open').click()
  const modal = page.getByTestId('imperial-ledger-modal')
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('heading', { name: 'Imperial Ledger' })).toBeVisible()

  const homeRow = page.getByTestId('imperial-ledger-row-terra-prime')
  await expect(homeRow).toBeVisible()
  await expect(homeRow).toContainText('Helios Prime')

  await expect(page.getByTestId('imperial-ledger-forecast')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-forecast-row-food')).toBeVisible()

  await expect(page.getByTestId('imperial-ledger-totals-row')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-totals-row')).toContainText('Empire total')

  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()
})