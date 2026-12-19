import { test, expect } from '@playwright/test'

async function dismissTutorialIfPresent(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('accepting and delivering a guild contract pays the reward', async ({ page }) => {
  await page.goto('/')
  await dismissTutorialIfPresent(page)

  const panel = page.getByTestId('merchant-guild-panel')
  await expect(panel).toBeVisible({ timeout: 15_000 })

  await page.waitForTimeout(500)
  await page.evaluate(() => {
    const key = 'galactic-empire-save-v2'
    const raw = localStorage.getItem(key)
    if (!raw) return
    const data = JSON.parse(raw) as {
      state?: {
        resources?: Record<string, number>
        merchantGuild?: {
          offers: Array<{
            id: string
            resource: string
            quantity: number
            deadlineCycles: number
            rewardKind: string
            rewardAmount: number
            depositCredits: number
          }>
          active: unknown[]
          cyclesUntilRefresh: number
        }
      }
    }
    if (!data.state) return
    data.state.resources = {
      minerals: 500,
      energy: 200,
      food: 500,
      credits: 500,
      alloys: 100,
    }
    data.state.merchantGuild = {
      offers: [
        {
          id: 'e2e-guild-offer',
          resource: 'minerals',
          quantity: 50,
          deadlineCycles: 8,
          rewardKind: 'credits',
          rewardAmount: 180,
          depositCredits: 8,
        },
      ],
      active: [],
      cyclesUntilRefresh: 5,
    }
    localStorage.setItem(key, JSON.stringify(data))
  })

  await page.reload()
  await dismissTutorialIfPresent(page)
  await expect(panel).toBeVisible({ timeout: 15_000 })

  const creditsItem = page.locator('.resource-item[data-resource="credits"]')
  const readCredits = async () => {
    const valueText = await creditsItem.locator('.resource-value').innerText()
    return Number(valueText.replace(/[^\d.]/g, ''))
  }
  const beforeCredits = await readCredits()

  const accept = page.getByTestId('guild-accept-e2e-guild-offer')
  await expect(accept).toBeEnabled()
  await accept.click()

  await expect(page.getByTestId('guild-active-e2e-guild-offer')).toBeVisible()
  expect(await readCredits()).toBe(beforeCredits - 8)

  const deliver = page.getByTestId('guild-deliver-e2e-guild-offer')
  await expect(deliver).toBeEnabled()
  await deliver.click()

  await expect(page.getByTestId('guild-active-e2e-guild-offer')).toHaveCount(0)
  await expect.poll(readCredits).toBe(beforeCredits - 8 + 180)
})