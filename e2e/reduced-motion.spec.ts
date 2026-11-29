import { test, expect } from '@playwright/test'

test.describe('prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' })

  test('matchMedia reports reduce and CSS shortens animations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/')
    await expect(page.locator('.resource-bar')).toBeVisible({ timeout: 15_000 })

    const prefersReduce = await page.evaluate(() =>
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
    expect(prefersReduce).toBe(true)

    const animationDuration = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.className = 'victory-banner'
      document.body.appendChild(probe)
      const duration = getComputedStyle(probe).animationDuration
      probe.remove()
      return duration
    })

    const durationMs = animationDuration.endsWith('ms')
      ? Number.parseFloat(animationDuration)
      : Number.parseFloat(animationDuration) * 1000
    expect(durationMs).toBeLessThan(50)
  })
})