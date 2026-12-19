import { test, expect } from '@playwright/test'

async function skipTutorialIfVisible(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('question mark opens shortcuts overlay and Escape closes it', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await skipTutorialIfVisible(page)

  const overlay = page.getByTestId('keyboard-shortcuts-overlay')
  await expect(overlay).toHaveCount(0)
  await page.keyboard.press('?')
  await expect(overlay).toBeVisible()
  await expect(overlay).toContainText('Jump to panels')
  await page.keyboard.press('Escape')
  await expect(overlay).toHaveCount(0)
})

test('number key scrolls to stellar cartograph panel', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await skipTutorialIfVisible(page)

  const galaxyPanel = page.locator('[data-tutorial-id="galaxy-panel"]')
  await page.keyboard.press('4')
  await expect(galaxyPanel).toBeInViewport()
})

test('shortcuts ghost button opens the overlay', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await skipTutorialIfVisible(page)

  await bar.getByRole('button', { name: '? Shortcuts' }).click()
  const overlay = page.getByTestId('keyboard-shortcuts-overlay')
  await expect(overlay).toBeVisible()
  await overlay.getByRole('button', { name: 'Close' }).click()
  await expect(overlay).toHaveCount(0)
})