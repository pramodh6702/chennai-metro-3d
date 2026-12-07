import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const OUT = path.join(process.cwd(), 'shots')
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-gpu-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const logs = []
page.on('console', (m) => { if (m.type() === 'error') logs.push(`[error] ${m.text()}`) })
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`))
await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' })
await page.waitForTimeout(5000)

const tab = async (name) => page.getByRole('button', { name, exact: true }).first().click()

// day mode
await page.getByTitle('Switch to day mode').click()
await page.waitForTimeout(2500)
await page.screenshot({ path: path.join(OUT, 'day-overview.png') })

// explore + selected station
await tab('Explore')
await page.waitForTimeout(1500)
await page.getByPlaceholder('Search stations').fill('Koyambedu')
await page.waitForTimeout(500)
await page.getByRole('button', { name: /Koyambedu/ }).first().click()
await page.waitForTimeout(2500)
await page.screenshot({ path: path.join(OUT, 'day-explore.png') })

// passenger
await tab('Passenger')
await page.waitForTimeout(3500)
await page.screenshot({ path: path.join(OUT, 'day-passenger.png') })

// map
await tab('Map')
await page.waitForTimeout(1500)
await page.screenshot({ path: path.join(OUT, 'day-map.png') })

// cameras
await tab('Live Cameras')
await page.waitForTimeout(2000)
await page.screenshot({ path: path.join(OUT, 'day-cameras.png') })

console.log('ERRORS:', logs.join('\n') || '(none)')
await browser.close()
