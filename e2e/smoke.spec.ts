import { test, expect } from '@playwright/test'

test('loads Ascendancy of Iron Suns shell', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Ascendancy of Iron Suns/i)
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await expect(bar.locator('.empire-mandate')).toContainText('Throne Mandate')
  await expect(bar.locator('.empire-name')).toHaveText('Solar Ascendancy')
})

test('new mandate confirm cancel keeps current progress', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip' }).click()
    await expect(tutorial).toBeHidden()
  }
  const empireName = await bar.locator('.empire-name').innerText()
  await bar.getByRole('button', { name: 'New Mandate' }).click()
  const dialog = page.locator('.confirm-dialog-layer')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(dialog).toBeHidden()
  await expect(bar.locator('.empire-name')).toHaveText(empireName)
})

test('new mandate enter with cancel focused does not reset', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip' }).click()
    await expect(tutorial).toBeHidden()
  }
  const empireName = await bar.locator('.empire-name').innerText()
  await bar.getByRole('button', { name: 'New Mandate' }).click()
  const dialog = page.locator('.confirm-dialog-layer')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(dialog).toBeHidden()
  await expect(bar.locator('.empire-name')).toHaveText(empireName)
})

test('rejects garbage import and leaves mandate unchanged', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip' }).click()
    await expect(tutorial).toBeHidden()
  }
  const empireName = await bar.locator('.empire-name').innerText()
  const saveInput = page.locator('.mandate-save-input')
  await saveInput.setInputFiles({
    name: 'garbage-mandate.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{ "format": "galactic-empire-save", "version": 99, "state": {} }'),
  })
  const dialog = page.locator('.confirm-dialog-layer')
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Import save' }).click()
  await expect(dialog).toBeHidden()
  await expect(bar.locator('.empire-name')).toHaveText(empireName)
  await expect(page.locator('.event-warning .event-message')).toContainText(/Import failed/i)
})

test('shows warden tutorial on a fresh mandate', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('galactic-empire-save-v2'))
  await page.reload()
  await expect(page.locator('.tutorial-overlay')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#tutorial-title')).toContainText('Warden of the Iron Sun')
})
