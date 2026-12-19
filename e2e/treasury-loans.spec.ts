import { test, expect } from '@playwright/test'

test('imperial treasury loan credits the mandate and shows active loan', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const creditsItem = bar.locator('.resource-item[data-resource="credits"]')
  await expect(creditsItem).toBeVisible()
  const creditsBeforeText = await creditsItem.locator('.resource-value').textContent()
  const creditsBefore = Number(creditsBeforeText?.replace(/[^\d.-]/g, '') ?? 0)

  await page.getByTestId('imperial-ledger-open').click()
  await expect(page.getByTestId('imperial-ledger-modal')).toBeVisible()

  await page.getByTestId('treasury-loan-offer-200').click()
  const confirm = page.locator('.confirm-dialog-layer')
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Borrow', exact: true }).click()

  await expect(page.getByTestId('treasury-loan-active')).toBeVisible()
  await expect(page.getByTestId('treasury-loan-active')).toContainText('Remaining balance')

  await page.getByRole('button', { name: 'Close' }).click()

  const creditsAfterText = await creditsItem.locator('.resource-value').textContent()
  const creditsAfter = Number(creditsAfterText?.replace(/[^\d.-]/g, '') ?? 0)
  expect(creditsAfter).toBeGreaterThanOrEqual(creditsBefore + 200)
})