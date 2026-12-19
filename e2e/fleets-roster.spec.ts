import { test, expect } from '@playwright/test'

test('fleets roster opens, sorts, and focuses the armada', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await bar.getByTestId('fleets-roster-open').click()
  const modal = page.getByTestId('fleets-roster-modal')
  await expect(modal).toBeVisible()
  await expect(modal.getByRole('heading', { name: 'Empire fleets roster' })).toBeVisible()

  const armadaRow = page.getByTestId('fleets-roster-row-imperial-armada')
  await expect(armadaRow).toBeVisible()

  await page.getByTestId('fleets-roster-sort-ships').click()
  const shipsHeader = modal.locator('th').filter({ has: page.getByTestId('fleets-roster-sort-ships') })
  await expect(shipsHeader).toHaveAttribute('aria-sort', /ascending|descending/)

  await armadaRow.click()
  await expect(modal).toBeHidden()

  const panel = page.locator('.fleet-panel')
  await expect(panel).toBeVisible()
})

test('fleets roster opens with R shortcut', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await page.keyboard.press('r')
  await expect(page.getByTestId('fleets-roster-modal')).toBeVisible()
})

test('fleets roster closes with Escape', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  await bar.getByTestId('fleets-roster-open').click()
  await expect(page.getByTestId('fleets-roster-modal')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByTestId('fleets-roster-modal')).toBeHidden()
})