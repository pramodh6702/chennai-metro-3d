import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const OUT = path.join(process.cwd(), 'shots')
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)

// night default
await page.screenshot({ path: path.join(OUT, 'n-overview.png'), clip: { x: 300, y: 120, width: 760, height: 560 } })

// day
await page.getByTitle('Switch to day mode').click()
await page.waitForTimeout(2500)
await page.screenshot({ path: path.join(OUT, 'd-overview.png'), clip: { x: 300, y: 120, width: 760, height: 560 } })

// top view
await page.getByTitle('Top view').click()
await page.waitForTimeout(2500)
await page.screenshot({ path: path.join(OUT, 'd-top.png'), clip: { x: 300, y: 120, width: 760, height: 560 } })

// perspective + zoom in
await page.getByTitle('Perspective view').click()
await page.waitForTimeout(2200)
await page.getByTitle('Zoom in').click()
await page.waitForTimeout(600)
await page.getByTitle('Zoom in').click()
await page.waitForTimeout(1600)
await page.screenshot({ path: path.join(OUT, 'd-zoomed.png'), clip: { x: 300, y: 120, width: 760, height: 560 } })

// explore + station
await page.getByRole('button', { name: 'Explore', exact: true }).first().click()
await page.waitForTimeout(1200)
await page.getByPlaceholder('Search stations').fill('Koyambedu')
await page.waitForTimeout(500)
await page.getByRole('button', { name: /Koyambedu/ }).first().click()
await page.waitForTimeout(2800)
await page.screenshot({ path: path.join(OUT, 'd-station.png'), clip: { x: 300, y: 120, width: 760, height: 560 } })

// passenger
await page.getByRole('button', { name: 'Passenger', exact: true }).first().click()
await page.waitForTimeout(3500)
await page.screenshot({ path: path.join(OUT, 'd-passenger.png'), clip: { x: 320, y: 110, width: 800, height: 560 } })

// map
await page.getByRole('button', { name: 'Map', exact: true }).first().click()
await page.waitForTimeout(1600)
await page.screenshot({ path: path.join(OUT, 'd-map.png'), clip: { x: 220, y: 100, width: 1000, height: 650 } })

// cameras
await page.getByRole('button', { name: 'Live Cameras', exact: true }).first().click()
await page.waitForTimeout(1600)
await page.screenshot({ path: path.join(OUT, 'd-cameras.png'), clip: { x: 0, y: 54, width: 1440, height: 788 } })

console.log('ERRORS:', errors.join('\n') || '(none)')
await browser.close()
