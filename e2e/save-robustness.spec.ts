import { test, expect } from '@playwright/test'
import { buildMandateSaveFile } from '../src/game/saveFile'
import { createInitialState } from '../src/game/initialState'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('corrupt import shows a warning and leaves the mandate unchanged', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  const empireName = await bar.locator('.empire-name').innerText()
  const saveInput = page.locator('.mandate-save-input')

  await saveInput.setInputFiles({
    name: 'broken-mandate.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'galactic-empire-save',
        version: 99,
        exportedAt: new Date().toISOString(),
        state: {},
      })
    ),
  })

  const dialog = page.locator('.confirm-dialog-layer')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Import save' }).click()
  await expect(dialog).toBeHidden()

  await expect(bar.locator('.empire-name')).toHaveText(empireName)
  await expect(page.locator('.event-warning .event-message')).toContainText(/Import failed/i)
  await expect(page.locator('.event-warning .event-message')).toContainText(/Unsupported save version/i)
})

test('corrupt autosave falls back to a fresh mandate with backup', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('galactic-empire-save-v2', '{broken autosave'))
  await page.reload()

  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await expect(bar.locator('.empire-name')).toHaveText('Solar Ascendancy')

  const backup = await page.evaluate(() =>
    localStorage.getItem('galactic-empire-save-v2-corrupt-backup')
  )
  expect(backup).toBe('{broken autosave')

  await dismissTutorialIfPresent(page)
  await expect(page.getByText(/stored mandate could not be read/i)).toBeVisible()
})

test('valid export still imports successfully', async ({ page }) => {
  const file = buildMandateSaveFile({
    ...createInitialState(),
    empireName: 'Import Probe Ascendancy',
    tickCount: 51,
  })
  const json = JSON.stringify(file)

  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  const saveInput = page.locator('.mandate-save-input')
  await saveInput.setInputFiles({
    name: 'probe-mandate.json',
    mimeType: 'application/json',
    buffer: Buffer.from(json),
  })
  await page.locator('.confirm-dialog-layer').getByRole('button', { name: 'Import save' }).click()

  await expect(bar.locator('.empire-name')).toHaveText('Import Probe Ascendancy')
})