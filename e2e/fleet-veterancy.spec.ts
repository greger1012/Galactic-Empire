import { test, expect } from '@playwright/test'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('new mandate shows Green fleet veterancy in the fleet panel', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)

  const veterancyControl = page.getByTestId('fleet-veterancy-control')
  await expect(veterancyControl).toBeVisible()

  await expect(page.getByTestId('fleet-veterancy-rank')).toHaveText('Green')
  await expect(page.getByTestId('fleet-veterancy-effect')).toContainText('no combat modifiers')
  await expect(page.getByTestId('fleet-veterancy-progress')).toContainText('0 battle XP')
})