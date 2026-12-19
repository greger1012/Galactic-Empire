import { test, expect } from '@playwright/test'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('building upgrade shows reserve advisory when spend crosses floor', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)

  await bar.getByTestId('imperial-ledger-open').click()
  const modal = page.getByTestId('imperial-ledger-modal')
  await expect(modal).toBeVisible()

  const mineralsReserve = modal.getByTestId('imperial-ledger-reserve-minerals')
  await mineralsReserve.fill('80')
  await mineralsReserve.blur()

  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()

  const upgradeButton = page.locator('.building-card .btn-upgrade').first()
  await expect(upgradeButton).toBeVisible({ timeout: 10_000 })
  const hint = upgradeButton.locator('[data-testid="cost-shortfall-hint"]')
  await expect(hint).toContainText(/below reserve/i)
})