// Opens dist/index.html over file:// in headless Chrome, fails on console errors or if the models did not load.
import { chromium } from 'playwright-core'
import { resolve } from 'node:path'

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1000, height: 700 } })
const problems = []
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`))
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
await page.goto('file://' + resolve('dist/index.html'))
await page.waitForTimeout(3000)
// Place a sawmill via the build menu on a hex next to the headquarters (ring 1 is always meadow).
await page.click('[data-tool=sawmill]')
await page.mouse.click(497 + 27, 328 + 31)
const built = await page.evaluate(() => window.world.buildings.size)
console.log('buildings placed:', built)
if (built !== 1) problems.push('expected 1 building to be placed')
await page.click('[data-tool=road]')
// Draw a few roads around the headquarters (screen centre-ish) and catch carriers mid-walk.
for (const [dx, dy] of [[54, 0], [108, 0], [-54, 0], [-108, 0], [27, 31], [-27, 31], [27, -31], [-27, -31], [0, 62]]) await page.mouse.click(497 + dx, 328 + dy)
console.log('roads built:', await page.evaluate(() => window.world.roads.size))
await page.mouse.move(500, 250)
await page.waitForTimeout(500)
await page.screenshot({ path: 'dist-screenshot.png' })
await browser.close()
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('OK: no console errors; screenshot in dist-screenshot.png')
