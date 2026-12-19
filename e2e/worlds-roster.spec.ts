import { test, expect } from '@playwright/test'

test('worlds roster opens, sorts, and jumps to a planet', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await bar.getByTestId('worlds-roster-open').click()
  const modal = page.getByTestId('worlds-roster-modal')
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('heading', { name: 'Empire worlds roster' })).toBeVisible()

  const homeRow = page.getByTestId('worlds-roster-row-terra-prime')
  await expect(homeRow).toBeVisible()

  await page.getByTestId('worlds-roster-sort-population').click()
  const populationHeader = modal.locator('th').filter({ has: page.getByTestId('worlds-roster-sort-population') })
  await expect(populationHeader).toHaveAttribute('aria-sort', /ascending|descending/)

  await homeRow.click()
  await expect(modal).toBeHidden()

  const panel = page.locator('[data-tutorial-id="planet-panel"]')
  await expect(panel).toBeVisible()
  await expect(panel).toContainText('Helios Prime')
})

test('worlds roster opens with W shortcut', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await page.keyboard.press('w')
  await expect(page.getByTestId('worlds-roster-modal')).toBeVisible()
})