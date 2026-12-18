import type { Locator } from 'playwright'
import { test, expect } from './fixture'

test.use({ initialTool: 'home', seed: 'hotfix' })

async function fitsWidth(element: Locator) {
  await expect(element).toBeVisible()
  await expect.poll(() => element.evaluate(el => ({
    left: el.getBoundingClientRect().left >= -1,
    right: el.getBoundingClientRect().right <= window.innerWidth + 1,
    overflow: el.scrollWidth - el.clientWidth <= 2,
  }))).toEqual({ left: true, right: true, overflow: true })
}

const toolScreens = [
  '.workrail-home', '.workrail-plan', '.workrail-node', '.termrail', '.postrail-workspace', '.device-screen', '.filerail',
]

for (const locale of ['ko', 'en', 'ja', 'zh-CN'] as const) {
  test(`tool navigation, language settings and popup controls fit both window sizes in ${locale}`, async ({ desktop: { page } }) => {
    await page.evaluate(locale => window.workrailLocale!.save(locale), locale)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    const dock = page.locator('.workrail-dock')
    for (const size of [{ width: 640, height: 400 }, { width: 1280, height: 800 }]) {
      await page.setViewportSize(size)
      for (const [index, selector] of toolScreens.entries()) {
        const tab = dock.getByRole('button').nth(index)
        await tab.click()
        await expect(tab).toHaveAttribute('aria-current', 'page')
        await fitsWidth(tab)
        await fitsWidth(page.locator(selector))
        if (selector === '.postrail-workspace') {
          const name = page.locator('.pr-request-name h1')
          // The short-window grid used to squeeze this heading to a single letter per line.
          const lines = await name.evaluate(el => {
            const range = document.createRange()
            range.selectNodeContents(el)
            return range.getClientRects().length
          })
          expect(lines).toBeLessThanOrEqual(2)
        }
      }
      await dock.getByRole('button', {name:'DeviceRail', exact:true}).click()
      await page.locator('.device-toolbar [data-wr-variant=solid]').click()
      const device = page.locator('.device-dialog')
      await fitsWidth(device)
      await expect(device.locator('.glass-popup-footer')).toBeInViewport({ ratio: 1 })
      await page.keyboard.press('Escape')
      await page.locator('.window-controls button').nth(2).click()
      await page.locator('#settings-tab-language').click()
      const setting = page.locator('#workrail-display-language')
      await fitsWidth(setting)
      await expect(setting).toBeInViewport({ ratio: 1 })
      await fitsWidth(page.locator('.settings-tabs'))
      await page.locator('#settings-tab-menu').click()
      await fitsWidth(page.locator('.menu-settings'))
      await fitsWidth(page.locator('.menu-settings li[data-tool="filerail"]'))
      await page.keyboard.press('Escape')
    }
  })
}

test('a long tooltip wraps while settings tabs scroll to keep the selection visible', async ({ desktop: { page } }) => {
  await page.setViewportSize({ width: 640, height: 400 })
  const sample = 'DisplayLanguagePreferences'.repeat(8)
  await page.locator('.workrail-dock button').nth(1).click()
  await page.locator('.planrail-policy').focus()
  const tip = page.locator('.app-tooltip')
  await expect(tip).toBeVisible()
  await tip.evaluate((el, text) => { el.firstChild!.textContent = text }, sample)
  // Popper updates its collision offset after ResizeObserver measures the new content.
  await expect.poll(async () => (await tip.boundingBox())?.width ?? Infinity).toBeLessThan(630)
  await fitsWidth(tip)
  await page.keyboard.press('Escape')
  await page.locator('.window-controls button').nth(2).click()
  const tab = page.locator('#settings-tab-language')
  await tab.evaluate((el, text) => { el.textContent = text }, sample)
  const strip = page.locator('.settings-tabs')
  await expect(strip).toBeInViewport({ ratio: 1 })
  await expect(tab).toHaveCSS('white-space','nowrap')
  await expect(tab).toHaveCSS('height','40px')
  expect(await strip.evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
  const first = page.locator('#settings-tab-updates')
  const last = page.locator('#settings-tab-menu')
  // Font metrics can put the last tab between pixels even at 100% zoom.
  // Exercise the scroll limit on both sides of the rounding boundary.
  for (const offset of [0.25, 0.5, 0.75]) {
    await first.evaluate((el, px) => { el.style.marginInlineEnd = px + 'px' }, offset)
    await first.press('End')
    await expect(last).toBeFocused()
    await expect(last).toBeInViewport({ ratio: 1 })
    await last.press('Home')
    await expect(first).toBeFocused()
    await expect(first).toBeInViewport({ ratio: 1 })
  }
  await first.evaluate(el => el.style.removeProperty('margin-inline-end'))
  await first.press('End')
  await expect(last).toBeFocused()
  await expect(last).toBeInViewport({ ratio: 1 })
  await last.press('ArrowLeft')
  await expect(tab).toBeFocused()
  await expect(tab).toBeInViewport({ ratio: 1 })
  await expect(tab).toHaveCSS('color', 'rgb(138, 214, 202)')
  expect(await tab.evaluate(el => getComputedStyle(el, '::after').borderBottomWidth)).toBe('2px')
  await expect(page.locator('#workrail-display-language')).toBeInViewport({ ratio: 1 })
  await tab.press('Home')
  await expect(first).toBeFocused()
  await expect(first).toBeInViewport({ ratio: 1 })
})
