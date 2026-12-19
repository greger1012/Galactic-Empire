import { test, expect } from '@playwright/test'
import { classifyGameEvent } from '../src/game/eventLogFilters'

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
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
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
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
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
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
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

test('chronicle topic filter shows only that topic and All restores the log', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
  await page.locator('.mandate-save-input').setInputFiles({
    name: 'garbage-mandate.json',
    mimeType: 'application/json',
    buffer: Buffer.from('not json'),
  })
  const dialog = page.locator('.confirm-dialog-layer')
  await dialog.getByRole('button', { name: 'Import save' }).click()
  await expect(dialog).toBeHidden()

  const log = page.locator('.event-log')
  const entries = log.locator('.events .event')
  const filters = log.getByRole('group', { name: /filter chronicle/i })
  const allButton = filters.getByRole('button', { name: /^All \d+$/ })
  const cartographyButton = filters.getByRole('button', { name: /^Cartography \d+$/ })

  await expect(allButton).toHaveAttribute('aria-pressed', 'true')
  const allMessages = await entries.locator('.event-message').allInnerTexts()
  const total = allMessages.length
  const cartography = allMessages.filter((m) => classifyGameEvent(m) === 'cartography')
  expect(cartography.length).toBeGreaterThan(0)
  expect(total).toBeGreaterThan(cartography.length)
  await expect(allButton).toHaveText(new RegExp(`All\\s*${total}$`))
  await expect(cartographyButton).toHaveText(new RegExp(`Cartography\\s*${cartography.length}$`))

  await cartographyButton.click()
  await expect(cartographyButton).toHaveAttribute('aria-pressed', 'true')
  await expect(allButton).toHaveAttribute('aria-pressed', 'false')
  await expect(entries.locator('.event-message')).toHaveText(cartography)
  await expect(log.getByText(/Import failed/i)).toHaveCount(0)

  await allButton.click()
  await expect(allButton).toHaveAttribute('aria-pressed', 'true')
  await expect(entries.locator('.event-message')).toHaveText(allMessages)
})

test('unaffordable commission shows Need more resource hint', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
  const carrierButton = page
    .locator('.ship-card')
    .filter({ hasText: 'Sovereign Carrier' })
    .getByRole('button', { name: /Commission/i })
  await expect(carrierButton).toBeDisabled()
  const hint = carrierButton.locator('[data-testid="cost-shortfall-hint"]')
  await expect(hint).toBeVisible()
  await expect(hint).toContainText(/Need \d+ more Adamant/i)
  await expect(hint).toContainText(/\(~\d+ cycles?\)|(not increasing)/i)
})

test('resource bar tooltip shows detail on hover and focus', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
  const adamant = bar.locator('.resource-item[data-resource="minerals"]')
  await adamant.hover()
  const tooltip = page.locator('[data-testid="resource-bar-tooltip"]')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText('Adamant')
  await expect(tooltip).toContainText(/per cycle/i)
  await page.mouse.move(0, 0)
  await expect(tooltip).toHaveCount(0)
  await adamant.focus()
  await expect(tooltip).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(tooltip).toHaveCount(0)
})

test('export save updates last-saved indicator', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('galactic-empire-save-v2'))
  await page.reload()
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
  const indicator = page.getByTestId('last-saved-indicator')
  await expect(indicator).toContainText(/Saved just now/i)
  await bar.getByRole('button', { name: 'Export save' }).click()
  await expect(indicator).toContainText(/Saved just now/i)
})

test('shows warden tutorial on a fresh mandate', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.removeItem('galactic-empire-save-v2'))
  await page.reload()
  await expect(page.locator('.tutorial-overlay')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#tutorial-title')).toContainText('Read your stockpile')
})
