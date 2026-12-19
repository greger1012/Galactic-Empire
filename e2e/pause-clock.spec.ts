import { test, expect } from '@playwright/test'

async function skipTutorialIfVisible(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

function parseCycleFromBar(text: string): number {
  const match = text.match(/Mandate Cycle\s+(\d+)/i)
  if (!match) throw new Error(`Could not parse cycle from: ${text}`)
  return Number(match[1])
}

test('pause holds cycle and resources, resume continues', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await skipTutorialIfVisible(page)

  const tickText = () => bar.locator('.tick-counter').innerText()
  await expect
    .poll(async () => parseCycleFromBar(await tickText()), { timeout: 8_000 })
    .toBeGreaterThan(0)

  const pauseButton = bar.getByRole('button', { name: 'Pause mandate clock', pressed: false })
  await pauseButton.click()
  await expect(bar.getByTestId('mandate-clock-paused')).toBeVisible()
  await expect(bar.getByRole('button', { name: 'Resume mandate clock', pressed: true })).toBeVisible()

  const cyclePaused = parseCycleFromBar(await tickText())
  const adamantPausedBaseline = await bar
    .locator('.resource-item[data-resource="minerals"] .resource-value')
    .innerText()

  await page.waitForTimeout(2_500)

  expect(parseCycleFromBar(await tickText())).toBe(cyclePaused)
  const adamantPaused = await bar
    .locator('.resource-item[data-resource="minerals"] .resource-value')
    .innerText()
  expect(adamantPaused).toBe(adamantPausedBaseline)

  await bar.getByRole('button', { name: 'Resume mandate clock', pressed: true }).click()
  await expect(bar.getByTestId('mandate-clock-paused')).toHaveCount(0)

  await expect
    .poll(async () => parseCycleFromBar(await tickText()), { timeout: 5_000 })
    .toBeGreaterThan(cyclePaused)
  await expect
    .poll(
      async () =>
        bar.locator('.resource-item[data-resource="minerals"] .resource-value').innerText(),
      { timeout: 5_000 },
    )
    .not.toBe(adamantPausedBaseline)
})