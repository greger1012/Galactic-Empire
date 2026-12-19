import { test, expect } from '@playwright/test'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('selling a batch on the trade exchange increases credits', async ({ page }) => {
  await page.goto('/')
  await dismissTutorialIfPresent(page)

  const panel = page.getByTestId('trade-exchange-panel')
  await expect(panel).toBeVisible({ timeout: 15_000 })

  const creditsItem = page.locator('.resource-item[data-resource="credits"]')
  await expect(creditsItem).toBeVisible()
  const readCredits = async () => {
    const valueText = await creditsItem.locator('.resource-value').innerText()
    return Number(valueText.replace(/[^\d.]/g, ''))
  }
  const beforeValue = await readCredits()

  const sellButton = page.getByTestId('trade-sell-minerals-50')
  await expect(sellButton).toBeEnabled()
  await sellButton.click()

  await expect.poll(readCredits).toBeGreaterThan(beforeValue)
})