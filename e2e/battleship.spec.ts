import { test, expect } from '@playwright/test'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('shipyard lists the Dominion Battleship with alloy cost', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as {
      state?: {
        resources?: Record<string, number>
        planets?: Array<{ id: string; buildings?: Array<{ type: string; level: number }> }> }
    }
    if (data.state?.resources) {
      data.state.resources.minerals = 5000
      data.state.resources.energy = 5000
      data.state.resources.credits = 5000
      data.state.resources.alloys = 200
    }
    const home = data.state?.planets?.find((p) => p.id === 'terra-prime')
    if (home) {
      const shipyard = home.buildings?.find((b) => b.type === 'shipyard')
      if (shipyard) {
        shipyard.level = 5
      } else {
        home.buildings = [...(home.buildings ?? []), { type: 'shipyard', level: 5 }]
      }
    }
    localStorage.setItem(key, JSON.stringify(data))
  })
  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorialIfPresent(page)

  const battleshipCard = page.locator('.ship-card[data-ship-type="battleship"]')
  await expect(battleshipCard).toBeVisible({ timeout: 10_000 })
  await expect(battleshipCard).toContainText('Dominion Battleship')
  await expect(battleshipCard).toContainText('Armada Value: 130')
  const commissionBtn = battleshipCard.getByRole('button', { name: /Commission/ })
  await expect(commissionBtn).toContainText('🔩120')
})