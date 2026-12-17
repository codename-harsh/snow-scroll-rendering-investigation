const { test, expect } = require('@playwright/test')
const { pathToFileURL } = require('node:url')
const path = require('node:path')

const url = process.env.DEMO_URL || pathToFileURL(path.resolve(__dirname, '../docs/index.html')).href
const channel = process.env.CHANNEL
const exe = process.env.BROWSER_PATH
test.use({
  browserName: process.env.ENGINE || 'chromium',
  launchOptions: { ...(exe && { executablePath: exe }), ...(channel && { channel }) }
})

async function checkSnow(page) {
  for (const canvas of await page.locator('.ridge').all()) {
    const result = await canvas.evaluate(c => {
      const {width, height} = c
      const data = c.getContext('2d').getImageData(0, 0, width, height).data
      let coverage = 0
      for (let x = 0; x < width; x++) {
        for (let y = 0; y < height; y++) {
          const i = (y * width + x) * 4
          if (data[i] > 180 && data[i + 3] > 180) {
            coverage++
            break
          }
        }
      }
      const r = c.getBoundingClientRect()
      const p = c.closest('.panel').querySelector('.pane').getBoundingClientRect()
      return { coverage: coverage / width, inPane: r.top >= p.top && r.bottom <= p.bottom }
    })
    expect(result.coverage).toBeGreaterThan(0.9)
    expect(result.inPane).toBeTruthy()
    await expect(canvas).toBeVisible()
  }
}

for (const width of [1440, 390]) {
  test('scroll, resize and reset at ' + width + 'px', async ({page}) => {
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.setViewportSize({ width, height: 900 })
    await page.goto(url)
    await expect(page.locator('.fixed .card .ridge')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await checkSnow(page)
    for (const id of ['scroll','resize']) {
      await page.locator('#' + id).click()
      await expect(page.locator('#status')).toContainText('Finished')
      expect(parseInt(await page.locator('.original .peak').innerText())).toBeGreaterThan(10)
      await expect(page.locator('.fixed .peak')).toHaveText('0 px')
      await expect(page.locator('.original .gap')).toHaveText('0 px')
      await checkSnow(page)
      if (process.env.SHOTS && id === 'resize') {
        await page.screenshot({path: path.join(process.env.SHOTS, 'demo-' + width + '.png')})
      }
    }
    await page.locator('#width').press('Home')
    await expect(page.locator('#pct')).toHaveText('55%')
    await expect(page.locator('.fixed .peak')).toHaveText('0 px')
    await checkSnow(page)
    await page.locator('#reset').click()
    await expect(page.locator('#pct')).toHaveText('94%')
    await expect(page.locator('.original .peak')).toHaveText('0 px')
    expect(errors).toEqual([])
  })
}

test('wheel input, interrupted runs and reduced motion', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto(url)
  await expect(page.locator('#motion')).toHaveText('Resume flakes')
  await page.locator('#motion').click()
  await expect(page.locator('#motion')).toHaveText('Pause flakes')
  await page.locator('.fixed .pane').hover()
  await page.mouse.wheel(0, 54)
  await expect.poll(() => page.locator('.original .pane').evaluate(p => p.scrollTop)).toBeGreaterThan(0)
  await expect(page.locator('.fixed .peak')).toHaveText('0 px')
  await page.locator('#resize').click()
  await page.locator('#reset').click()
  await page.setViewportSize({width: 320, height: 760})
  await expect(page.locator('.original .gap')).toHaveText('0 px')
  await expect(page.locator('#pct')).toHaveText('94%')
  await expect(page.locator('#status')).toContainText('Ready')
  await checkSnow(page)
})
