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

// Economy: on a fresh island build woodcutter -> sawmill -> HQ with roads and check that planks come out.
await page.click('[data-go]')
const chain = await page.evaluate(() => {
  const w = window.world
  const key = (h) => `${h.q},${h.r}`
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]
  const nb = (h) => DIRS.map(([q, r]) => ({ q: h.q + q, r: h.r + r }))
  const near = (h) => Math.max(Math.abs(h.q), Math.abs(h.r), Math.abs(h.q + h.r)) <= 3
  const spots = []
  for (let q = -3; q <= 3; q++) for (let r = -3; r <= 3; r++) if (near({ q, r })) spots.push({ q, r })
  // Lay a road from the HQ to a woodcutter's door: breadth-first over free meadow, then build in path order.
  let wood = null, door = null, prev = null
  for (const cand of spots.filter((h) => w.canPlace('woodcutter', h))) {
    const meadow = (h) => w.map.tiles.get(key(h))?.terrain === 'meadow' && near(h) && key(h) !== key(cand) && key(h) !== '0,0'
    prev = new Map([['0,0', null]])
    const queue = [{ q: 0, r: 0 }]
    for (let i = 0; i < queue.length && !door; i++) {
      for (const n of nb(queue[i])) {
        if (!meadow(n) || prev.has(key(n))) continue
        prev.set(key(n), queue[i])
        queue.push(n)
        if (nb(n).some((x) => key(x) === key(cand))) { door = n; break }
      }
    }
    if (door) { wood = cand; break }
  }
  if (!door) return 'no woodcutter spot with a road path'
  const path = []
  for (let h = door; h && key(h) !== '0,0'; h = prev.get(key(h))) path.unshift(h)
  for (const h of path) w.toggleRoad(h)
  if (!w.place('woodcutter', wood)) return 'woodcutter refused'
  const saw = nb({ q: 0, r: 0 }).find((h) => w.canPlace('sawmill', h))
  if (!saw || !w.place('sawmill', saw)) return 'sawmill refused'
  return 'ok'
})
console.log('chain setup:', chain)
if (chain !== 'ok') problems.push('chain setup failed: ' + chain)
await page.click('#hud .speed button:nth-child(4)') // x3
await page.evaluate(() => window.scene.refreshRoads())
await page.mouse.move(500, 328)
await page.mouse.wheel(0, -950) // zoom in on the HQ for the close-up screenshot
let stock
for (let i = 0, shot = false; i < 60; i++) {
  await page.waitForTimeout(i < 3 ? 250 : 1000)
  if (!shot && (shot = await page.evaluate(() => window.world.carriers.some((c) => c.carrying)))) await page.screenshot({ path: 'dist-chain-early.png' }) // a carrier with an item
  stock = await page.evaluate(() => ({ ...window.world.stock, hud: document.getElementById('hud').textContent }))
  if (stock.plank > 26) break // 30 - 2 (woodcutter) - 2 (sawmill) = 26 until the sawmill delivers
}
await page.screenshot({ path: 'dist-chain.png' })
console.log('stock after chain:', JSON.stringify(stock))
if (!(stock.plank > 26)) problems.push('no planks reached the HQ: ' + JSON.stringify(stock))
await browser.close()
if (problems.length) { console.error(problems.join('\n')); process.exit(1) }
console.log('OK: no console errors; screenshot in dist-screenshot.png')
