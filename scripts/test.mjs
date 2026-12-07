import { chromium } from 'playwright-core'

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('404')) errors.push(m.text()) })
const results = []
const check = (name, cond, extra = '') => results.push({ name, ok: !!cond, extra })
const dbg = () => page.evaluate(() => window.__metroDebug?.())

await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(4500)

// 1. header + overview
check('header brand', await page.getByText('CHENNAI METRO').first().isVisible())
check('stats stations 144', (await page.locator('text=144').count()) > 0)
const d0 = await dbg()
check('3D scene draw calls > 20', d0.calls > 20, `calls=${d0.calls}`)
check('3D city buildings', d0.instanced.some((i) => i.count > 5000))
check('trains exist', d0.trains >= 5, `trains=${d0.trains}`)

// 2. day/night
await page.getByTitle('Switch to day mode').click()
await page.waitForTimeout(500)
check('day mode active', (await page.getByTitle('Switch to night mode').count()) === 1)

// 3. pause + speed
await page.getByTitle('Pause simulation').click()
await page.waitForTimeout(300)
check('paused', (await dbg()).playing === false)
await page.getByTitle('Resume simulation').click()
await page.getByRole('button', { name: '2×', exact: true }).click()
check('speed 2x', (await dbg()).speed === 2)
await page.getByRole('button', { name: '1×', exact: true }).click()

// 4. camera dock
await page.getByTitle('Top view').click()
await page.waitForTimeout(2200)
const dTop = await dbg()
check('top view raises camera', dTop.cameraPosition[1] > 800, JSON.stringify(dTop.cameraPosition))
await page.getByTitle('Reset camera').click()
await page.waitForTimeout(2200)
const dReset = await dbg()
check('reset camera returns', dReset.cameraPosition[1] < 2000, JSON.stringify(dReset.cameraPosition))

// 5. explore + corridor focus
await page.getByRole('button', { name: 'Explore', exact: true }).first().click()
await page.waitForTimeout(800)
check('sidebar visible', await page.getByText('Chennai Metro Network').first().isVisible())
await page.getByRole('button', { name: /Blue Line/ }).first().click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: 'Focus corridor' }).first().click()
await page.waitForTimeout(1200)
check('corridor info card', await page.getByText('Corridor focus', { exact: true }).isVisible())

// 6. station search + info
await page.getByPlaceholder('Search stations').fill('Koyambedu')
await page.waitForTimeout(400)
await page.getByRole('button', { name: /Koyambedu/ }).first().click()
await page.waitForTimeout(1800)
check('station panel name', await page.getByText('Koyambedu').first().isVisible())
check('station panel coordinates', (await page.getByText(/Coordinates/).count()) > 0)
check('station panel interchange', (await page.getByText('Interchange', { exact: true }).count()) > 0)

// 7. route planner (Overview tab)
await page.getByRole('button', { name: 'Overview', exact: true }).first().click()
await page.waitForTimeout(800)
await page.getByPlaceholder('Origin station').click()
await page.getByPlaceholder('Origin station').fill('Central')
await page.waitForTimeout(300)
await page.getByTestId('station-option').filter({ hasText: 'Chennai Central' }).first().click()
await page.getByPlaceholder('Destination station').fill('Koyambedu')
await page.waitForTimeout(300)
await page.getByTestId('station-option').filter({ hasText: 'Koyambedu' }).first().click()
await page.getByRole('button', { name: 'Plan route' }).click()
await page.waitForTimeout(900)
check('journey distance shown', (await page.getByText('Distance').count()) > 0)
check('journey legs shown', (await page.getByText(/Green Line/).count()) > 0)
const journeyStops = await page.locator('text=stops').count()
check('journey stop counts', journeyStops > 0)

// 8. map tab
await page.getByRole('button', { name: 'View on network map' }).click()
await page.waitForTimeout(1200)
check('map title', await page.getByText('Chennai Metro Network Map').first().isVisible())
const circles = await page.locator('svg circle').count()
check('map stations rendered', circles > 100, `circles=${circles}`)
const g0 = await page.locator('svg g[transform]').first().getAttribute('transform')
await page.getByTitle('Zoom in').click()
await page.waitForTimeout(300)
const g1 = await page.locator('svg g[transform]').first().getAttribute('transform')
check('map zoom changes transform', g0 !== g1, `${g0} -> ${g1}`)

// 9. passenger
await page.getByRole('button', { name: 'Passenger', exact: true }).first().click()
await page.waitForTimeout(3000)
check('passenger title', await page.getByText('Passenger Experience').first().isVisible())
check('passenger canvas', (await page.locator('canvas').count()) === 1)

// 10. cameras
await page.getByRole('button', { name: 'Live Cameras', exact: true }).first().click()
await page.waitForTimeout(1500)
check('camera viewpoints panel', await page.getByText('Camera Viewpoints').first().isVisible())
await page.getByRole('button', { name: /Station Entrance/ }).click()
await page.waitForTimeout(2200)
const dCam = await dbg()
check('camera preset switches to station mode', dCam?.cameraMode === 'station', dCam?.cameraMode)

// 11. settings
await page.getByTitle('Settings').click()
await page.waitForTimeout(400)
check('settings panel', await page.getByText('Display & Graphics').first().isVisible())
await page.getByRole('button', { name: 'high', exact: true }).click()
await page.waitForTimeout(300)
check('quality high selected', await page.getByRole('button', { name: 'high', exact: true }).first().evaluate((el) => el.className.includes('signal-cyan')))
await page.getByTitle('Settings').click()

// 12. line visibility toggle via map legend
await page.getByRole('button', { name: 'Map', exact: true }).first().click()
await page.waitForTimeout(800)
const beforePaths = await page.locator('svg path[stroke-width="4.5"]').count()
await page.getByRole('button', { name: /Red Line/ }).first().click()
await page.waitForTimeout(400)
const afterPaths = await page.locator('svg path[stroke-width="4.5"]').count()
check('line toggle hides map line', afterPaths < beforePaths, `${beforePaths} -> ${afterPaths}`)

console.log('\n===== RESULTS =====')
let fails = 0
for (const r of results) {
  if (!r.ok) fails++
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.extra ? '  (' + r.extra + ')' : ''}`)
}
console.log(`\n${results.length - fails}/${results.length} passed`)
console.log('PAGE ERRORS:', errors.length ? errors.join('\n') : '(none)')
await browser.close()
process.exit(fails ? 1 : 0)
