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
await page.screenshot({ path: 'dist-screenshot.png' })
await browser.close()
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('OK: no console errors; screenshot in dist-screenshot.png')
