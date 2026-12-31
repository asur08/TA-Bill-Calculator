/**
 * End-to-end check of the BUILT app in a real browser (Chromium via Playwright).
 * Run with: npm run check:e2e   (builds first, then starts `vite preview` itself and stops it at the end).
 *
 *  - no request ever leaves the app's own address; no console errors; the security policy is in the page
 *  - spec test 1 is filled in through the real form and gives Rs 5,118.75 / Rs 5,119.00
 *  - every screen fits a 360 px wide phone with no sideways scrolling (screenshots in artifacts/)
 *  - the bill prints on A4 as the office form (5 pages) plus the annexure (artifacts/bill-test1.pdf)
 *  - the printed bill has no QR code; the checker opens the .tabill file; the bill is passed, kept after a reload, and exported to Excel
 *  - a team trip in two browsers: officer A shares a link (nothing personal in it), officer B opens it, changes one arrival,
 *    and both bills open side by side in the checker with the change highlighted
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

/** A fresh browser (its own storage), watched for outside requests and console problems. */
async function watchedPage(browser, outside, problems) {
  const context = await browser.newContext({ viewport: { width: 360, height: 740 }, acceptDownloads: true })
  const page = await context.newPage()
  page.on('request', (r) => {
    const u = r.url()
    if (!u.startsWith(BASE) && !u.startsWith('data:') && !u.startsWith('blob:')) outside.push(u)
  })
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) problems.push(m.text()) })
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  await page.emulateMedia({ media: 'screen' })
  return { context, page }
}

async function officerDetails(page, name, level) {
  await page.getByLabel('Name', { exact: true }).fill(name)
  await page.getByLabel('Designation', { exact: true }).selectOption('Intelligence Officer')
  await page.getByLabel('Pay level').selectOption(String(level))
  await page.getByLabel('Basic pay (Rs)').selectOption({ index: 1 })
  await page.getByLabel('Headquarters').fill('Kochi')
  await page.getByLabel('Date of submitting the claim').fill('2026-02-10')
}

async function downloadBill(page, name) {
  await page.getByRole('button', { name: 'Work out the bill' }).click()
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download .tabill' }).click()])
  const path = `${ART}/${name}.tabill`
  await file.saveAs(path)
  return path
}

async function teamTrip(browser, outside, problems) {
  // Officer A: the team trip, a room shared with officer 2, then Share with team
  const a = await watchedPage(browser, outside, problems)
  await a.page.goto(`${BASE}/#/officer`)
  await a.page.getByLabel('This is a team trip').check()
  await officerDetails(a.page, 'Asha Menon', 7)
  const journey = async (n, from, to, dep, arr) => {
    await a.page.getByRole('button', { name: 'Add journey' }).click()
    const box = a.page.locator('fieldset', { hasText: `Journey ${n}` })
    await box.getByLabel('From', { exact: true }).fill(from)
    await box.getByLabel('To', { exact: true }).fill(to)
    await box.getByLabel('Scheduled departure').fill(dep)
    await box.getByLabel('Scheduled arrival').fill(arr)
    await box.getByLabel('Fare paid (Rs)').fill('1500')
    await box.getByLabel('Ticket or PNR number').fill(`PNR-A${n}`)
  }
  await journey(1, 'Kochi', 'Chennai', '2026-02-02T08:00', '2026-02-02T20:00')
  await journey(2, 'Chennai', 'Kochi', '2026-02-04T08:00', '2026-02-04T20:00')
  await a.page.getByRole('button', { name: 'Add hotel stay' }).click()
  const hotel = a.page.locator('fieldset', { hasText: 'Hotel stay 1' })
  await hotel.getByLabel('Check-in date').fill('2026-02-02')
  await hotel.getByLabel('Check-out date').fill('2026-02-04')
  await hotel.getByLabel('Hotel name').fill('Hotel Bay')
  await hotel.getByLabel('City').fill('Chennai')
  await hotel.getByLabel('Room charge (without GST) (Rs)').fill('6000')
  await hotel.getByLabel('Hotel bill number').fill('HB-12')
  await hotel.getByLabel('Officer 2').check()
  await hotel.getByLabel('Hotel bill attached').check()
  const share = await a.page.getByText(/Your share: Rs 3,000\.00/).count()
  check('a room shared by two shows each officer\'s share', share === 1)
  await a.page.getByRole('button', { name: 'Share with team' }).click()
  const link = await a.page.getByLabel('Team link').inputValue()
  const packed = decodeURIComponent(link)
  const personal = ['Asha', 'Menon', 'Intelligence', 'PNR-A', '150000', 'E1001'].filter((x) => packed.includes(x))
  check('the team link is a #/join/ link on this site with nothing personal in it', link.startsWith(`${BASE}/#/join/`) && link.length <= 2000 && personal.length === 0, `${link.length} characters${personal.length ? `, contains ${personal.join(', ')}` : ''}`)
  await a.page.screenshot({ path: `${ART}/team-share-360.png`, fullPage: true })
  check('the team form fits a 360 px phone', (await sideways(a.page)) <= 360)
  const fileA = await downloadBill(a.page, 'team-officer-1')

  // Officer B, in another browser: open the link, be officer 2, add own details, change one arrival
  const b = await watchedPage(browser, outside, problems)
  await b.page.goto(link)
  await b.page.getByLabel('Which officer are you?').selectOption('2')
  await b.page.getByRole('button', { name: 'Join team trip' }).click()
  const filled = (await b.page.locator('fieldset', { hasText: 'Journey 2' }).getByLabel('From', { exact: true }).inputValue()) === 'Chennai'
  const room = await b.page.locator('fieldset', { hasText: 'Hotel stay 1' }).getByLabel('Hotel name').inputValue()
  check('officer B gets the journeys and the shared room filled in, and the address is #/officer again', filled && room === 'Hotel Bay' && b.page.url().endsWith('#/officer'))
  await officerDetails(b.page, 'Biju Paul', 9)
  for (const n of [1, 2]) {
    const box = b.page.locator('fieldset', { hasText: `Journey ${n}` })
    await box.getByLabel('Class travelled').selectOption('2AC')
    await box.getByLabel('Fare paid (Rs)').fill('1600')
    await box.getByLabel('Ticket or PNR number').fill(`PNR-B${n}`)
  }
  await b.page.locator('fieldset', { hasText: 'Journey 2' }).getByLabel('Scheduled arrival').fill('2026-02-04T21:30')
  await b.page.locator('fieldset', { hasText: 'Hotel stay 1' }).getByLabel('Hotel bill attached').check()
  check('the changed journey is marked "differs from team trip" on the form', (await b.page.locator('.badge', { hasText: 'differs from team trip' }).count()) === 1)
  const fileB = await downloadBill(b.page, 'team-officer-2')
  const dagger = await b.page.locator('.printable-bill').getByText('† differs from team trip').count()
  check('the printed bill marks the change with † and the footnote', dagger >= 1)

  // Checker: both bills side by side
  await a.page.goto(`${BASE}/#/checker`)
  await a.page.getByText("Compare a team's bills").click()
  await a.page.getByLabel('Open several .tabill files').setInputFiles([fileA, fileB])
  const table = a.page.locator('table[aria-label^="Team trip T-"]')
  await table.waitFor({ timeout: 20000 })
  const marked = await table.locator('td.differs').count()
  check('the checker shows both bills side by side with the changed arrival highlighted', (await table.locator('thead th').count()) === 3 && marked === 1, `${marked} highlighted cell(s)`)
  await a.page.screenshot({ path: `${ART}/team-checker-360.png`, fullPage: true })
  await a.context.close()
  await b.context.close()
}

/** An LTC claim (the home town test claim) typed into the LTC tab, worked out, checked, passed and exported. */
async function medRun(browser, outside, problems) {
  const { context, page } = await watchedPage(browser, outside, problems)
  await page.goto(`${BASE}/#/med`)
  const t = page.locator('.med-tab')
  await t.getByRole('heading', { level: 2, name: 'Medical claim' }).waitFor({ timeout: 20000 })
  await t.getByLabel('Name', { exact: true }).first().fill('R. Pillai')
  await t.getByLabel('Designation', { exact: true }).selectOption('Intelligence Officer')
  await t.getByLabel('Employee ID (optional)').fill('E2001')
  await t.getByLabel('Pay level').selectOption('7')
  await t.getByLabel('Basic pay (Rs)').selectOption({ label: 'Rs 44,900' })
  await t.getByLabel('Headquarters').fill('Kochi')
  await t.getByLabel('CGHS card number').fill('CGHS-12345')
  await t.getByLabel('Patient', { exact: true }).selectOption('spouse')
  await t.getByLabel('Hospital name').fill('City Hospital')
  const cityOptions = await t.getByLabel('City for rates').locator('option').allInnerTexts()
  await t.getByLabel('City for rates').selectOption({ label: 'Another city' })
  const notLoaded = await t.getByText('Rates for this city are not loaded yet. Ask your accounts section.').count()
  check('only Tier II cities are offered; any other city says its rates are not loaded', cityOptions.join('|') === 'Choose…|Kochi|Thiruvananthapuram|Another city' && notLoaded === 1, cityOptions.join(', '))
  await t.getByLabel('City for rates').selectOption('Kochi')
  await t.getByLabel('Date of admission').fill('2026-06-01')
  await t.getByLabel('Date of discharge').fill('2026-06-05')
  await t.getByLabel('Ward stayed in').selectOption('PRIVATE')
  const item = (i) => t.locator('fieldset', { hasText: `Bill item ${i}` })
  const addCode = async (i, code, billed, mode) => {
    await t.getByRole('button', { name: 'Add CGHS item' }).click()
    await item(i).getByLabel('Find CGHS code or name').fill(code)
    await item(i).getByRole('option', { name: new RegExp(`^${code} `) }).click()
    if (mode) await item(i).getByLabel('How it was done').selectOption(mode)
    await item(i).getByLabel('Amount on the bill (Rs)').fill(billed)
  }
  await addCode(1, 'AG001', '60000')
  await addCode(2, 'OG002', '31500', 'sameSitting')
  await t.getByRole('button', { name: 'Add other item (medicines, implants…)' }).click()
  await item(3).getByLabel('What it is').fill('Medicines')
  await item(3).getByLabel('Amount on the bill (Rs)').fill('1250.50')
  await t.getByLabel('Date of submitting the claim').fill('2026-06-20')
  const wf = await sideways(page)
  await page.screenshot({ path: `${ART}/med-form-360.png`, fullPage: true })
  check('the medical form fits a 360 px phone', wf <= 360, `scrollWidth ${wf}`)

  await t.getByRole('button', { name: 'Work out the medical bill' }).click()
  await t.getByRole('heading', { level: 2, name: 'Medical bill' }).waitFor()
  const totals = await t.getByRole('list', { name: 'Medical totals' }).innerText()
  check('AG001 at the entitled semi-private rate plus OG002 at 50%: Rs 63,450.00, plus the medicines pending',
    /Rs 63,450\.00 plus 1 item pending \(Rs 1,250\.50 claimed\)/.test(totals.replace(/\s+/g, ' ')), totals.replace(/\s+/g, ' ').slice(0, 120))
  const wr = await sideways(page)
  await page.screenshot({ path: `${ART}/med-result-360.png`, fullPage: true })
  check('the medical bill fits a 360 px phone', wr <= 360, `scrollWidth ${wr}`)

  await page.emulateMedia({ media: 'print' })
  await page.pdf({ path: `${ART}/med-bill.pdf`, format: 'A4', printBackground: true })
  const pages = (readFileSync(`${ART}/med-bill.pdf`, 'latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
  check('the medical bill prints on A4 with no QR code', pages >= 1 && pages <= 4 && (await page.locator('.med-print img, .med-print svg, .med-print canvas').count()) === 0, `${pages} page(s), artifacts/med-bill.pdf`)
  await page.emulateMedia({ media: 'screen' })

  const [file] = await Promise.all([page.waitForEvent('download'), t.getByRole('button', { name: 'Download .medbill' }).click()])
  const path = `${ART}/${file.suggestedFilename()}`
  await file.saveAs(path)
  check('the .medbill file is named for the officer and the admission', file.suggestedFilename() === 'MED-E2001-2026-06-01.medbill' && readFileSync(path, 'utf8').startsWith('MED1:'), file.suggestedFilename())

  await page.goto(`${BASE}/#/ltc/checker`)
  await page.locator('.ltc-tab').getByLabel('Open an .ltcbill file').setInputFiles(path)
  const wrongTab = await page.getByText('This is a medical bill, not an LTC bill. Open it in the Medical tab.').waitFor({ timeout: 10000 }).then(() => true, () => false)
  check('the LTC checker sends a .medbill file to the Medical tab', wrongTab)

  await page.goto(`${BASE}/#/med/checker`)
  await t.getByLabel('Open a .medbill file').setInputFiles(path)
  const same = await t.getByText('No differences from the printed bill').waitFor({ timeout: 20000 }).then(() => true, () => false)
  check('the medical checker works the file out again and finds the same numbers', same)
  await t.getByLabel('Amount allowed for Medicines (Rs)').fill('1250.50')
  const decided = await t.getByRole('list', { name: 'Medical totals' }).innerText()
  check('the checker decides the medicines and the total includes them', /Rs 64,701\.00/.test(decided), decided.replace(/\s+/g, ' ').slice(0, 80))
  const wc = await sideways(page)
  await page.screenshot({ path: `${ART}/med-checker-360.png`, fullPage: true })
  check('the medical checker fits a 360 px phone', wc <= 360, `scrollWidth ${wc}`)
  await t.getByRole('button', { name: 'Pass bill' }).click()
  await t.getByText(/is in the medical register/).waitFor()

  await page.reload()
  await t.getByRole('navigation', { name: 'Medical screens' }).getByRole('link', { name: 'Register' }).click()
  const row = t.locator('table[aria-label="Passed medical bills"] tbody tr')
  await row.first().waitFor()
  const rowText = await row.first().innerText()
  check('the passed medical bill is in the medical register after a reload', /Rs 64,701\.00/.test(rowText) && (await row.count()) === 1, rowText.replace(/\s+/g, ' ').slice(0, 80))
  const [xl] = await Promise.all([page.waitForEvent('download'), t.getByRole('button', { name: 'Export to Excel' }).click()])
  const xlPath = `${ART}/${xl.suggestedFilename()}`
  await xl.saveAs(xlPath)
  const XLSX = await import('xlsx')
  const wb = (XLSX.default ?? XLSX).read(readFileSync(xlPath), { type: 'buffer' })
  const linesCsv = (XLSX.default ?? XLSX).utils.sheet_to_csv(wb.Sheets['Medical lines'])
  check('the medical register exports every line with its reason to Excel', /^Medical-register-\d{4}-\d{2}-\d{2}\.xlsx$/.test(xl.suggestedFilename()) && linesCsv.includes('same sitting') && linesCsv.includes('decided by the checker'), xl.suggestedFilename())

  await page.goto(`${BASE}/#/med/result`)
  page.once('dialog', (d) => d.accept())
  await t.getByRole('button', { name: 'Clear this claim from this computer' }).click()
  await t.getByRole('button', { name: 'Work out the medical bill' }).waitFor()
  const draft = await page.evaluate(() => localStorage.getItem('med.draft') ?? '')
  check('"Clear this claim" empties the medical form', !draft.includes('AG001'))

  const dbs = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))
  const other = await page.evaluate(() => [localStorage.getItem('ta.draft'), localStorage.getItem('ltc.draft')])
  check('the medical run left the TA and LTC drafts and registers alone', other.every((x) => x === null) && !dbs.includes('ta-bill-register') && !dbs.includes('ltc-register'), dbs.join(', '))
  await context.close()
}

async function ltcRun(browser, outside, problems) {
  const { context, page } = await watchedPage(browser, outside, problems)
  await page.goto(`${BASE}/#/ltc`)
  const t = page.locator('.ltc-tab')
  await t.getByLabel('Name', { exact: true }).first().fill('R. Pillai')
  await t.getByLabel('Designation', { exact: true }).selectOption('Intelligence Officer')
  await t.getByLabel('Employee ID (optional)').fill('E2001')
  await t.getByLabel('Pay level').selectOption('7')
  await t.getByLabel('Basic pay (Rs)').selectOption({ label: 'Rs 56,900' })
  await t.getByLabel('Headquarters').fill('Kochi')
  await t.getByLabel('Declared home town').fill('Madurai')
  await t.getByLabel('Leave from').fill('2026-05-02')
  await t.getByLabel('Leave to').fill('2026-05-11')
  const fam = (i) => t.locator('fieldset', { hasText: `Family member ${i}` })
  await fam(1).getByLabel('Name').fill('R. Pillai')
  await fam(1).getByLabel('Age').fill('45')
  await t.getByRole('button', { name: 'Add family member' }).click()
  await fam(2).getByLabel('Name').fill('S. Pillai')
  await fam(2).getByLabel('Age').fill('42')
  await t.getByRole('button', { name: 'Add family member' }).click()
  await fam(3).getByLabel('Relation').selectOption('son')
  await fam(3).getByLabel('Name').fill('A. Pillai')
  await fam(3).getByLabel('Age').fill('9')
  await t.getByRole('button', { name: 'Add journey' }).click()
  const j1 = t.locator('fieldset', { hasText: 'Journey 1' })
  await j1.getByLabel('Class travelled').selectOption('2AC')
  await j1.getByLabel('Date and time of departure').fill('2026-05-02T20:00')
  await j1.getByLabel('Fare paid for these people (Rs)').fill('3300')
  await j1.getByLabel('Ticket or PNR number').fill('PNR-L1')
  await t.getByRole('button', { name: 'Add return journey' }).click()
  const j2 = t.locator('fieldset', { hasText: 'Journey 2' })
  await j2.getByLabel('Date and time of departure').fill('2026-05-10T21:00')
  await j2.getByLabel('Fare paid for these people (Rs)').fill('3300')
  await j2.getByLabel('Ticket or PNR number').fill('PNR-L2')
  await t.getByLabel('Encash 10 days of earned leave with this LTC').check()
  await t.getByLabel('Date of submitting the claim').fill('2026-05-20')
  const wf = await sideways(page)
  await page.screenshot({ path: `${ART}/ltc-form-360.png`, fullPage: true })
  check('the LTC form fits a 360 px phone', wf <= 360, `scrollWidth ${wf}`)

  await t.getByRole('button', { name: 'Work out the LTC bill' }).click()
  await t.getByRole('heading', { level: 2, name: 'LTC bill' }).waitFor()
  const total = await t.getByText('Rs 36,567.00', { exact: true }).count()
  check('the LTC test claim gives Rs 36,567.00 (two fares and 10 days encashed)', total >= 1)
  const wr = await sideways(page)
  await page.screenshot({ path: `${ART}/ltc-result-360.png`, fullPage: true })
  check('the LTC bill fits a 360 px phone', wr <= 360, `scrollWidth ${wr}`)

  await page.emulateMedia({ media: 'print' })
  await page.pdf({ path: `${ART}/ltc-bill.pdf`, format: 'A4', printBackground: true })
  const pages = (readFileSync(`${ART}/ltc-bill.pdf`, 'latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length
  check('the LTC bill prints on A4 with no QR code', pages >= 1 && pages <= 4 && (await page.locator('.ltc-print img, .ltc-print svg').count()) === 0, `${pages} page(s), artifacts/ltc-bill.pdf`)
  await page.emulateMedia({ media: 'screen' })

  const [file] = await Promise.all([page.waitForEvent('download'), t.getByRole('button', { name: 'Download .ltcbill' }).click()])
  const path = `${ART}/${file.suggestedFilename()}`
  await file.saveAs(path)
  check('the .ltcbill file is named for the officer and the first journey', file.suggestedFilename() === 'LTC-E2001-2026-05-02.ltcbill' && readFileSync(path, 'utf8').startsWith('LTC1:'), file.suggestedFilename())

  await page.goto(`${BASE}/#/checker`)
  await page.getByLabel('Open a .tabill file').setInputFiles(path)
  const wrongTab = await page.getByText('This is an LTC bill, not a TA bill. Open it in the LTC tab.').waitFor({ timeout: 10000 }).then(() => true, () => false)
  check('the TA checker sends an .ltcbill file to the LTC tab', wrongTab)

  await page.goto(`${BASE}/#/ltc/checker`)
  await t.getByLabel('Open an .ltcbill file').setInputFiles(path)
  const same = await t.getByText('No differences from the printed bill').waitFor({ timeout: 20000 }).then(() => true, () => false)
  check('the LTC checker opens the file and finds no differences', same)
  const wc = await sideways(page)
  await page.screenshot({ path: `${ART}/ltc-checker-360.png`, fullPage: true })
  check('the LTC checker fits a 360 px phone', wc <= 360, `scrollWidth ${wc}`)
  await t.getByRole('button', { name: 'Pass bill' }).click()
  await t.getByText(/is in the LTC register/).waitFor()

  await page.reload()
  await t.getByRole('navigation', { name: 'LTC screens' }).getByRole('link', { name: 'Register' }).click()
  const row = t.locator('table[aria-label="Passed LTC bills"] tbody tr')
  await row.first().waitFor()
  const rowText = await row.first().innerText()
  check('the passed LTC bill is in the LTC register after a reload', /Rs 36,567\.00/.test(rowText) && (await row.count()) === 1, rowText.replace(/\s+/g, ' ').slice(0, 80))
  const wg = await sideways(page)
  await page.screenshot({ path: `${ART}/ltc-register-360.png`, fullPage: true })
  check('the LTC register fits a 360 px phone', wg <= 360, `scrollWidth ${wg}`)
  const [xl] = await Promise.all([page.waitForEvent('download'), t.getByRole('button', { name: 'Export to Excel' }).click()])
  await xl.saveAs(`${ART}/${xl.suggestedFilename()}`)
  const head = readFileSync(`${ART}/${xl.suggestedFilename()}`).subarray(0, 2).toString('latin1')
  check('the LTC register exports to its own Excel file', /^LTC-register-\d{4}-\d{2}-\d{2}\.xlsx$/.test(xl.suggestedFilename()) && head === 'PK', xl.suggestedFilename())

  const taRegister = await page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name))
  const taDraft = await page.evaluate(() => localStorage.getItem('ta.draft'))
  check('the LTC run left the TA draft and TA register alone', taDraft === null && !taRegister.includes('ta-bill-register'), taRegister.join(', '))
  await context.close()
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

    await teamTrip(browser, outside, problems)
    await ltcRun(browser, outside, problems)
    await medRun(browser, outside, problems)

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
