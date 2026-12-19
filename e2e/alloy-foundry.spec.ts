import { test, expect } from '@playwright/test'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('building an alloy foundry produces alloys', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as { state?: { resources?: Record<string, number> } }
    if (data.state?.resources) {
      data.state.resources.minerals = 600
      data.state.resources.energy = 600
      data.state.resources.credits = 600
    }
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  const alloysItem = page.locator('.resource-item[data-resource="alloys"]')
  await expect(alloysItem).toBeVisible()
  await expect(alloysItem.locator('.resource-label')).toHaveText(/Alloys/i)
  const readAlloys = async () => {
    const valueText = await alloysItem.locator('.resource-value').innerText()
    return Number(valueText.replace(/[^\d.]/g, ''))
  }
  expect(await readAlloys()).toBe(0)

  const foundryCard = page.locator('.building-card').filter({ hasText: 'Alloy Foundry' })
  await expect(foundryCard).toBeVisible()
  await expect(foundryCard.getByTestId('building-recipe-alloyFoundry')).toContainText('🔩2')
  await expect(foundryCard).toContainText('Level 0')

  const build = foundryCard.getByRole('button', { name: /Upgrade/ })
  await expect(build).toBeEnabled()
  await build.click()
  await expect(foundryCard).toContainText('Level 1')

  await expect.poll(readAlloys, { timeout: 10_000 }).toBeGreaterThan(0)
  await expect(page.getByTestId('planet-net-alloys')).toContainText('+2.0')

  await alloysItem.focus()
  const tooltip = alloysItem.getByTestId('resource-bar-tooltip')
  await expect(tooltip).toBeVisible()
  await expect(tooltip).toContainText(/\+2 per cycle/)
})
