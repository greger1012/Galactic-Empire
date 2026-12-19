import { test, expect } from '@playwright/test'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('quick jump opens, searches, and jumps to a world', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)

  await page.keyboard.press('/')
  const palette = page.getByTestId('quick-jump-palette')
  await expect(palette).toBeVisible()

  const input = page.getByTestId('quick-jump-input')
  await expect(input).toBeFocused()

  await input.fill('helios prime')
  const homeOption = page.getByTestId('quick-jump-option-planet-terra-prime')
  await expect(homeOption).toBeVisible()
  await expect(homeOption).toHaveAttribute('aria-selected', 'true')

  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(palette).toBeHidden()

  const panel = page.locator('[data-tutorial-id="planet-panel"]')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Helios Prime')
})

test('quick jump closes on Escape', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)

  await page.keyboard.press('Control+k')
  const palette = page.getByTestId('quick-jump-palette')
  await expect(palette).toBeVisible()

  await page.keyboard.press('Escape')
  await expect(palette).toBeHidden()
})