import { test, expect } from '@playwright/test'

async function dismissTutorial(page: import('@playwright/test').Page) {
  const tutorial = page.locator('.tutorial-overlay')
  if (await tutorial.isVisible()) {
    await tutorial.getByRole('button', { name: 'Skip tutorial' }).click()
    await expect(tutorial).toBeHidden()
  }
}

test('fleet battle doctrine selector updates effect summary', async ({ page }) => {
  await page.goto('/')
  const bar = page.locator('.resource-bar')
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)

  const control = page.getByTestId('fleet-battle-doctrine-control')
  await expect(control).toBeVisible()

  const select = page.getByTestId('fleet-battle-doctrine-select')
  const effect = page.getByTestId('fleet-battle-doctrine-effect')

  await expect(effect).toContainText('no modifiers')

  await select.selectOption('aggressive')
  await expect(effect).toContainText('+15% damage dealt')
  await expect(effect).toContainText('+15% damage taken')

  await select.selectOption('defensive')
  await expect(effect).toContainText('−15% damage dealt')
  await expect(effect).toContainText('−20% damage taken')

  await select.selectOption('aggressive')
  await expect(select).toHaveValue('aggressive')

  await page.reload()
  await expect(bar).toBeVisible({ timeout: 15_000 })
  await dismissTutorial(page)
  await expect(page.getByTestId('fleet-battle-doctrine-select')).toHaveValue('aggressive')
  await expect(page.getByTestId('fleet-battle-doctrine-effect')).toContainText('+15% damage dealt')
})