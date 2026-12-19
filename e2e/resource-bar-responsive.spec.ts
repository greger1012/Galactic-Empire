import { test, expect } from '@playwright/test'

test('resource bar controls stay visible without overlap at 1024px', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/')

  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })

  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }

  const tithe = page.getByTestId('tithe-control')
  const edicts = page.getByTestId('edicts-control')
  const ledger = page.getByTestId('imperial-ledger-open')

  for (const loc of [tithe, edicts, ledger]) {
    await expect(loc).toBeVisible()
    const box = await loc.boundingBox()
    expect(box).not.toBeNull()
    if (!box) return
    expect(box.width).toBeGreaterThan(0)
    expect(box.height).toBeGreaterThan(0)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.y).toBeGreaterThanOrEqual(0)
  }

  const titheBox = await tithe.boundingBox()
  const edictsBox = await edicts.boundingBox()
  const ledgerBox = await ledger.boundingBox()
  if (!titheBox || !edictsBox || !ledgerBox) return

  const pairs: [typeof titheBox, typeof edictsBox][] = [
    [titheBox, edictsBox],
    [titheBox, ledgerBox],
    [edictsBox, ledgerBox],
  ]

  for (const [first, second] of pairs) {
  const overlapX = Math.min(first.x + first.width, second.x + second.width) - Math.max(first.x, second.x)
  const overlapY = Math.min(first.y + first.height, second.y + second.height) - Math.max(first.y, second.y)
  const overlapArea = overlapX > 0 && overlapY > 0 ? overlapX * overlapY : 0
  const smallerArea = Math.min(first.width * first.height, second.width * second.height)
  expect(overlapArea).toBeLessThan(smallerArea * 0.15)
  }
})