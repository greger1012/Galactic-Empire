import { test, expect } from '@playwright/test'

test('imperial ledger shows home world and empire totals', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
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

  await expect(page.getByTestId('imperial-ledger-resource-flows')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-resource-flows-minerals')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Resource flows' })).toBeVisible()

  await expect(page.getByTestId('imperial-ledger-history-empty')).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()

  const tickText = () => bar.locator('.tick-counter').innerText()
  await expect
    .poll(async () => {
      const match = (await tickText()).match(/Mandate Cycle\s+(\d+)/i)
      return match ? Number(match[1]) : 0
    }, { timeout: 10_000 })
    .toBeGreaterThanOrEqual(3)

  await bar.getByTestId('imperial-ledger-open').click()
  await expect(modal).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-history')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-history-minerals')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-history-empty')).toHaveCount(0)

  await expect(page.getByTestId('imperial-ledger-totals-row')).toBeVisible()
  await expect(page.getByTestId('imperial-ledger-totals-row')).toContainText('Empire total')

  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()
})