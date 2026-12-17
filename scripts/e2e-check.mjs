/**
 * End-to-end check of the BUILT app in a real browser (Chromium via Playwright).
 * Run with: npm run check:e2e   (builds first, then starts `vite preview` itself and stops it at the end).
 *
 *  - no request ever leaves the app's own address; no console errors; the security policy is in the page
 *  - spec test 1 is filled in through the real form and gives Rs 5,118.75 / Rs 5,119.00
 *  - every screen fits a 360 px wide phone with no sideways scrolling (screenshots in artifacts/)
 *  - the bill prints on A4 as the office form (5 pages) plus the annexure (artifacts/bill-test1.pdf)
 *  - the printed bill has no QR code; the checker opens the .tabill file; the bill is passed, kept after a reload, and exported to Excel
 */
import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync } from 'node:fs'

const PORT = 4199
const BASE = `http://localhost:${PORT}`
const ART = 'artifacts'
const require = createRequire(import.meta.url)

function loadPlaywright() {
  for (const id of ['playwright', process.env.PLAYWRIGHT_PATH, '/opt/node-tools/node_modules/playwright']) {
    if (!id) continue
    try { return require(id) } catch { /* try the next place */ }
  }
  throw new Error('Playwright was not found. Install it, or set PLAYWRIGHT_PATH to its folder.')
}

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

async function startPreview() {
  const child = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(BASE)).ok) return child } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  child.kill()
  throw new Error('The preview server did not start')
}

async function fillClaim(page) {
  await page.goto(`${BASE}/#/officer`)
  await page.getByLabel('Name', { exact: true }).fill('A. Nair')
  await page.getByLabel('Designation', { exact: true }).selectOption('Intelligence Officer')
  await page.getByLabel('Employee ID').fill('E1001')
  await page.getByLabel('Pay level').selectOption('7')
  await page.getByLabel('Basic pay (Rs)').selectOption({ label: 'Rs 56,900' })
  await page.getByLabel('Headquarters').fill('Kochi')

  const journey = async (n, to, dep, arr, pnr) => {
    await page.getByRole('button', { name: 'Add journey' }).click()
    const box = page.locator('fieldset', { hasText: `Journey ${n}` })
    await box.getByLabel('To', { exact: true }).fill(to)
    await box.getByLabel('Scheduled departure').fill(dep)
    await box.getByLabel('Scheduled arrival').fill(arr)
    await box.getByLabel('Ticket or PNR number').fill(pnr)
  }
  await journey(1, 'Bengaluru', '2026-01-18T14:00', '2026-01-19T06:00', 'PNR1111111')
  await journey(2, 'Kochi', '2026-01-19T20:00', '2026-01-20T10:00', 'PNR2222222')

  await page.getByRole('button', { name: 'Add hotel stay' }).click()
  const hotel = page.locator('fieldset', { hasText: 'Hotel stay 1' })
  await hotel.getByLabel('Check-in date').fill('2026-01-18')
  await hotel.getByLabel('Check-out date').fill('2026-01-20')
  await hotel.getByLabel('Hotel name').fill('Hotel Test')
  await hotel.getByLabel('City').fill('Bengaluru')
  await hotel.getByLabel('Room charge (without GST) (Rs)').fill('2400')

  for (const [i, date] of ['2026-01-18', '2026-01-19', '2026-01-20'].entries()) {
    await page.getByRole('button', { name: 'Add local taxi day' }).click()
    const taxi = page.locator('fieldset', { hasText: `Local taxi ${i + 1}` })
    await taxi.getByLabel('Taxi date').fill(date)
    await taxi.getByLabel('Taxi amount (Rs)').fill('300')
    await taxi.getByLabel('Vehicle number').fill('KA01AB1234')
  }
  await page.getByLabel('Date of submitting the claim').fill('2026-01-25')
}

const sideways = (page) => page.evaluate(() => document.documentElement.scrollWidth)

async function main() {
  mkdirSync(ART, { recursive: true })
  const { chromium } = loadPlaywright()
  const server = await startPreview()
  const browser = await chromium.launch()
  try {
    const context = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true })
    const page = await context.newPage()

    const outside = []
    const problems = []
    page.on('request', (r) => {
      const u = r.url()
      if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u)
    })
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()) })
    page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))

    // The security policy is in the built page
    await page.goto(BASE)
    const csp = await page.evaluate(() => document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content') ?? '')
    check('security policy is in the built page', /default-src 'self'/.test(csp) && /connect-src 'self'/.test(csp), csp.slice(0, 60))

    // Spec test 1 through the real form
    await fillClaim(page)
    const w1 = await sideways(page)
    await page.screenshot({ path: `${ART}/officer-360.png`, fullPage: true })
    check('officer form fits a 360 px phone', w1 <= 360, `scrollWidth ${w1}`)
    await page.getByRole('button', { name: 'Work out the bill' }).click()
    await page.getByRole('heading', { level: 2, name: 'Result' }).waitFor()
    const exact = await page.getByText('Rs 5,118.75', { exact: true }).count()
    const rounded = await page.getByText('Rs 5,119.00', { exact: true }).count()
    check('spec test 1 gives Rs 5,118.75 exact and Rs 5,119.00 rounded', exact >= 1 && rounded >= 1)
    const w2 = await sideways(page)
    await page.screenshot({ path: `${ART}/result-360.png`, fullPage: true })
    check('result screen fits a 360 px phone', w2 <= 360, `scrollWidth ${w2}`)

    // PFMS entry sheet: follows the PFMS form, no Copy buttons, a click selects exactly one value, fits a phone
    await page.getByRole('link', { name: 'PFMS entry sheet' }).click()
    await page.getByRole('heading', { level: 2, name: 'PFMS entry sheet' }).waitFor()
    const parts = await page.getByRole('heading', { level: 3 }).allInnerTexts()
    const copyButtons = await page.getByRole('button', { name: /copy/i }).count()
    await page.locator('.pfms-value', { hasText: 'A. Nair' }).first().click()
    const selected = await page.evaluate(() => String(window.getSelection()))
    const wp = await sideways(page)
    await page.screenshot({ path: `${ART}/pfms-360.png`, fullPage: true })
    check(
      'PFMS entry sheet follows the PFMS form, has no Copy buttons, selects one value on a click, and fits a 360 px phone',
      parts[0] === 'Claimant Details' && parts.includes('Daily Allowance On Tour') && parts.at(-1) === 'Totals to match' && copyButtons === 0 && selected.trim() === 'A. Nair' && wp <= 360,
      `${parts.length} parts, ${copyButtons} copy buttons, selected "${selected.trim()}", scrollWidth ${wp}`,
    )
    await page.getByRole('link', { name: 'Back to the bill' }).first().click()
    await page.getByRole('heading', { level: 2, name: 'Result' }).waitFor()

    // Printing on A4
    await page.emulateMedia({ media: 'print' })
    await page.pdf({ path: `${ART}/bill-test1.pdf`, format: 'A4', printBackground: true })
    const pdf = readFileSync(`${ART}/bill-test1.pdf`, 'latin1')
    const pages = (pdf.match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
    check('the bill prints on A4: the 5-page office form plus a 1- or 2-page annexure', pages >= 6 && pages <= 7, `${pages} page(s), artifacts/bill-test1.pdf`)
    await page.screenshot({ path: `${ART}/print-preview.png`, fullPage: true })
    await page.emulateMedia({ media: 'screen' })

    // The printed bill carries no QR code; the officer downloads the .tabill file for the accounts section
    check('the printed bill carries no QR code', (await page.locator('.printable-bill img').count()) === 0)
    const [tabill] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .tabill' }).click()])
    await tabill.saveAs(`${ART}/${tabill.suggestedFilename()}`)

    // Checker: open the file, compare, pass, keep, export
    await page.goto(`${BASE}/#/checker`)
    await page.getByLabel('Open a .tabill file').setInputFiles(`${ART}/${tabill.suggestedFilename()}`)
    const same = await page.getByText('No differences from the printed bill').waitFor({ timeout: 20000 }).then(() => true, () => false)
    check('the checker opens the .tabill file and finds no differences', same)
    const w3 = await sideways(page)
    await page.screenshot({ path: `${ART}/checker-360.png`, fullPage: true })
    check('checker screen fits a 360 px phone', w3 <= 360, `scrollWidth ${w3}`)

    await page.getByRole('button', { name: 'Pass bill' }).click()
    await page.getByText(/is in the register/).waitFor()
    await page.reload()
    await page.getByRole('link', { name: 'Register' }).click()
    const row = page.locator('table[aria-label="Passed bills"] tbody tr')
    await row.first().waitFor()
    const rowText = await row.first().innerText()
    check('the passed bill is in the register, and still there after a reload', /Rs 5,119\.00/.test(rowText) && (await row.count()) === 1, rowText.replace(/\s+/g, ' ').slice(0, 80))
    const w4 = await sideways(page)
    await page.screenshot({ path: `${ART}/register-360.png`, fullPage: true })
    check('register screen fits a 360 px phone', w4 <= 360, `scrollWidth ${w4}`)

    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export to Excel' }).click()])
    await download.saveAs(`${ART}/${download.suggestedFilename()}`)
    const head = readFileSync(`${ART}/${download.suggestedFilename()}`).subarray(0, 2).toString('latin1')
    check('the register exports to an Excel file', /^TA-register-\d{4}-\d{2}-\d{2}\.xlsx$/.test(download.suggestedFilename()) && head === 'PK', download.suggestedFilename())

    await page.getByRole('link', { name: 'Settings' }).click()
    await page.getByRole('heading', { level: 2, name: 'Settings' }).waitFor()
    const w5 = await sideways(page)
    await page.screenshot({ path: `${ART}/settings-360.png`, fullPage: true })
    check('settings screen fits a 360 px phone and marks what is to be confirmed', w5 <= 360 && (await page.getByText('TO CONFIRM').count()) === 2, `scrollWidth ${w5}`)

    check('no request left the app (no analytics, no outside calls)', outside.length === 0, outside.join(', ') || 'only the app\'s own address')
    check('no console errors or warnings (this includes any security-policy violation)', problems.length === 0, problems.join(' | '))
  } finally {
    await browser.close()
    server.kill()
  }

  const failed = results.filter((r) => !r.ok)
  console.log(`\n${results.length - failed.length} of ${results.length} checks passed`)
  process.exit(failed.length === 0 ? 0 : 1)
}

main().catch((e) => { console.error(e); process.exit(1) })
