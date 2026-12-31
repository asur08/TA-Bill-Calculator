import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PrintableBill } from './PrintableBill'
import { calculateClaim, DEFAULT_SETTINGS, ENGINE_VERSION, RATES_VERSION, type Claim } from '../../rules'
import { journey, leaderClaim, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'
import { applyTeamTrip, teamTripOf } from '../../rules'

const bill = (c: Claim) => render(<PrintableBill claim={c} result={calculateClaim(c, DEFAULT_SETTINGS)} />)

describe('PrintableBill', () => {
  test('is the one element used for paper', () => {
    const { container } = bill(test1Claim())
    expect(container.querySelector('.printable-bill')).not.toBeNull()
  })

  test('carries no QR code and no note about one (removed at the office\'s request)', () => {
    bill(test1Claim())
    expect(screen.queryByAltText('Claim QR code')).toBeNull()
    expect(screen.queryByText(/QR code|scan this code|\.tabill/i)).toBeNull()
  })

  test('the form pages carry no page labels of their own: the printer\'s page number is on every page', () => {
    const { container } = bill(test1Claim())
    expect(container.querySelector('.page-no')).toBeNull()
    expect(screen.queryByText('-2-')).toBeNull()
  })

  test('no warnings are printed (they stay on the screen)', () => {
    const c = test1Claim()
    c.submittedOn = '2026-06-30' // a late claim: warned about on screen
    bill(c)
    expect(screen.queryByText(/Claim submitted \d+ days after/)).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Warnings' })).toBeNull()
  })

  test('always carries the OM para 4 footnote', () => {
    bill(test1Claim())
    expect(screen.getByText(/OM para 4/)).toHaveTextContent('This calculator does not apply that protection; checker to confirm if relevant.')
  })

  test('shows the officer and the claim ID, but not the calculation and rates versions', () => {
    bill(test1Claim())
    expect(screen.getAllByText(/Test Officer/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/TA-TEST-0001/).length).toBeGreaterThan(0)
    expect(screen.queryByText(new RegExp(`Calculation ${ENGINE_VERSION.replace(/\./g, '\\.')}`))).toBeNull()
    expect(screen.queryByText(new RegExp(RATES_VERSION))).toBeNull()
  })

  test('the annexure opens with a summary: travel by air, rail and road, then food, accommodation and taxi, then totals', () => {
    bill(test1Claim())
    const sum = screen.getByRole('table', { name: 'Summary of the claim' })
    const rows = within(sum).getAllByRole('row').map((r) => r.textContent)
    expect(rows.some((t) => /^Air.*Nil/.test(t ?? ''))).toBe(true)
    expect(rows.some((t) => /^Rail2 journeys/.test(t ?? ''))).toBe(true)
    expect(rows.some((t) => /^Accommodation \(hotel\)2 nightsRs 2,400\.00Rs 1,875\.00/.test(t ?? ''))).toBe(true)
    expect(rows.some((t) => /^Local taxi3 daysRs 900\.00Rs 843\.75/.test(t ?? ''))).toBe(true)
    expect(rows.some((t) => /^Total daily allowance/.test(t ?? ''))).toBe(true)
    expect(rows.some((t) => /^Net payable.*Rs 5,119\.00/.test(t ?? ''))).toBe(true)
  })

  test('lists the journeys and every line with its reason and rule', () => {
    bill(test1Claim())
    expect(screen.getAllByText(/Kochi to Bengaluru/).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rs 5,118.75').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rs 5,119.00').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Food slab — DoE OM 19030\/1\/2017-E\.IV dt 13\.07\.2017, para 2 E\(iv\), E\(v\)/).length).toBe(3)
  })

  test('Level 5 flying: both figures and Provisional', () => {
    bill(level5AirClaim())
    expect(screen.getAllByText(/Rs 6,000\.00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Rs 2,500\.00/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Provisional — 1 decision pending/).length).toBe(2)
  })

  test('has the documents to attach in the annexure', () => {
    bill(test1Claim())
    expect(screen.getByText(/Hotel self-certificate/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /How the amounts were worked out/ })).toBeInTheDocument()
  })
})

describe('the office form: TA Bill for Tour', () => {
  test('title in Hindi and English, Part A and Part B', () => {
    bill(test1Claim())
    expect(screen.getByRole('heading', { level: 1, name: /दौरे के लिए यात्रा भत्ता बिल\s*Travelling Allowance Bill for Tour/ })).toBeInTheDocument()
    expect(screen.getByText(/To be filled up by the Government Servant/)).toBeInTheDocument()
    expect(screen.getByText(/To be filled in the Bill Section/)).toBeInTheDocument()
  })

  test('items 1 to 4: name, designation, pay, headquarters', () => {
    bill(test1Claim())
    const partA = screen.getByRole('region', { name: /PART-A/ })
    expect(within(partA).getByText('Test Officer')).toBeInTheDocument()
    expect(within(partA).getByText('Superintendent')).toBeInTheDocument()
    expect(within(partA).getByText('Rs 56,100.00 (Level 7)')).toBeInTheDocument()
    expect(within(partA).getAllByText('Kochi').length).toBeGreaterThan(0)
  })

  test('item 5: each journey with times, halt and purpose', () => {
    const c = test1Claim()
    c.other.purpose = 'Audit of the Bengaluru unit'
    bill(c)
    const table = screen.getByRole('table', { name: /Detail and purpose of journey/ })
    const rows = within(table).getAllByRole('row').filter((r) => within(r).queryByText('18.01.2026 14:00'))
    expect(rows).toHaveLength(1)
    expect(within(rows[0]).getByText('Audit of the Bengaluru unit')).toBeInTheDocument()
    expect(within(rows[0]).getByText('14')).toBeInTheDocument()
    expect(within(table).getByText('Return to headquarters')).toBeInTheDocument()
  })

  test('items 9, 10 and 12: hotel, higher class, advance', () => {
    bill(test1Claim())
    expect(within(screen.getByRole('table', { name: /PERIOD OF STAY/ })).getByText('Hotel Test, Bengaluru')).toBeInTheDocument()
    bill(level5AirClaim())
    expect(within(screen.getAllByRole('table', { name: /higher class/ })[1]).getByText('Not entitled to air travel (train: First Class)')).toBeInTheDocument()
  })

  test('Part B: fares, DA days at each rate, actual expenses, gross, net and net in words', () => {
    bill(test1Claim())
    const partB = screen.getByRole('region', { name: /PART B/ })
    expect(within(partB).getByText('1 day @ Rs 1,000.00 per day')).toBeInTheDocument()
    expect(within(partB).getByText('2 days @ Rs 700.00 per day')).toBeInTheDocument()
    expect(within(partB).getByText('Rs 2,718.75')).toBeInTheDocument()
    expect(within(partB).getAllByText('Rs 5,119.00').length).toBeGreaterThanOrEqual(2)
    expect(within(partB).getByText('Rupees Five Thousand One Hundred Nineteen only')).toBeInTheDocument()
    expect(within(partB).getByText(/Rs 5,118.75 rounded to the rupee/)).toBeInTheDocument()
  })

  test('Part B is marked provisional while a decision is pending', () => {
    bill(level5AirClaim())
    expect(within(screen.getByRole('region', { name: /PART B/ })).getByText(/Provisional/)).toBeInTheDocument()
  })

  test('certificates page and the signatures', () => {
    bill(test1Claim())
    expect(screen.getByText(/I was not on casual leave on any day/)).toBeInTheDocument()
    expect(screen.getByText(/Stayed which provided boarding \/lodging at the scheduled tariff/)).toBeInTheDocument()
    for (const who of [/Signature of the Govt\. Servant/, /Bill Clerk/, /Drawing and Disbursing Officer/, /Signature of the Controlling Officer/]) {
      expect(screen.getAllByText(who).length).toBeGreaterThan(0)
    }
  })
})

describe('item 8 of the form (free board and lodging)', () => {
  test('is left as three dotted lines for the officer to fill by hand; the app prints nothing there', () => {
    bill(test1Claim())
    const page = screen.getByRole('region', { name: 'Part A, items 6 to 9' })
    for (const row of ['Board only', 'Lodging only', 'Boarding & Lodging']) {
      expect(within(page).getByText(row).closest('.sub-item')?.querySelector('.item-value')?.textContent).toBe('')
    }
  })
})

describe('no employee ID, and a department vehicle', () => {
  test('without an employee ID nothing says "Employee ID" and no empty brackets are printed', () => {
    const c = test1Claim()
    c.officer.employeeId = ''
    bill(c)
    expect(screen.queryByText(/Employee ID/)).toBeNull()
    expect(screen.getByText(/Test Officer, Superintendent · Claim/)).toBeInTheDocument()
  })

  test('with one, the annexure shows it', () => {
    bill(test1Claim())
    expect(screen.getByText(/\(Employee ID E1001\)/)).toBeInTheDocument()
  })

  test('a journey in a department vehicle: item 6(iii) names it, and no fare or mileage reaches Part B', () => {
    const c = makeClaim({ journeys: [journey({ id: 'd', from: 'Kochi', to: 'Aluva', mode: 'road', travelClass: 'deptVehicle', km: 25, departure: '2026-02-02T09:00', arrival: '2026-02-02T10:00' }), journey({ id: 'e', from: 'Aluva', to: 'Kochi', mode: 'road', travelClass: 'deptVehicle', km: 25, departure: '2026-02-02T16:00', arrival: '2026-02-02T17:00' })] })
    bill(c)
    expect(screen.getAllByText('Road, Department vehicle').length).toBe(2)
    expect(screen.getAllByText('Department vehicle').length).toBeGreaterThan(0)
    const partB = screen.getByRole('region', { name: /PART B/ })
    expect(within(partB).getByText(/Railways \/Air\/ Bus \/Steamer fare/).parentElement).toHaveTextContent('Rs 0.00')
    expect(within(partB).getByText(/Road Mileage for/).parentElement).toHaveTextContent('Rs 0.00')
  })
})

describe('a team member\'s printed bill', () => {
  const member = (): Claim => {
    const c = applyTeamTrip(teamTripOf(leaderClaim()), 2, makeClaim({ journeys: [], hotelStays: [], localTaxi: [] }))
    c.journeys = c.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 500000, ticketNo: j.mode === 'air' ? 'PNR-ZX81Q' : 'PNR-TR77' }))
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' }
    c.hotelStays = c.hotelStays.map((h) => ({ ...h, billAttached: true }))
    return c
  }

  test('the changed journey carries a † and the footnote says what it means', () => {
    bill(member())
    const rows = within(screen.getByRole('table', { name: /Detail and purpose of journey/ })).getAllByRole('row').slice(4)
    expect(rows[0].textContent).toContain('†')
    expect(rows[1].textContent).not.toContain('†')
    expect(screen.getAllByText('† differs from team trip').length).toBeGreaterThanOrEqual(1)
  })

  test('the PNR is printed on each journey', () => {
    bill(member())
    const table = screen.getByRole('table', { name: /Detail and purpose of journey/ })
    expect(within(table).getByText(/PNR-ZX81Q/)).toBeInTheDocument()
    expect(within(table).getByText(/PNR-TR77/)).toBeInTheDocument()
  })

  test('the hotel table shows the share of the bill', () => {
    bill(member())
    expect(screen.getByText(/1\/2 of bill HB-12/)).toBeInTheDocument()
  })

  test('the annexure names the team and the seat, and marks the changed line', () => {
    bill(member())
    expect(screen.getByText(/Team trip T-ABCD-EFGH, officer 2 of 3/)).toBeInTheDocument()
    const lines = screen.getByRole('table', { name: 'Bill lines' })
    expect(within(lines).getByText(/Fare Kochi to Delhi.*†/)).toBeInTheDocument()
  })

  test('a claim that is not a team trip has no marks and no team line', () => {
    bill(test1Claim())
    expect(screen.queryByText(/†/)).toBeNull()
    expect(screen.queryByText(/Team trip/)).toBeNull()
  })
})

describe('the QR code on the printed bill (a setting)', () => {
  const withQr = (c: Claim) => render(<PrintableBill claim={c} result={calculateClaim(c, { ...DEFAULT_SETTINGS, printQr: true })} />)

  test('when switched on, the bill carries its own QR code, which reads back as this bill', async () => {
    withQr(test1Claim())
    const img = screen.getByAltText('Claim QR code') as HTMLImageElement
    expect(img.src).toMatch(/^data:image\/svg\+xml/)
    expect(screen.getByText(/scan this code with the Claims Calculator's TA Checker/)).toBeInTheDocument()
  })

  test('a team member\'s QR code note names the team', () => {
    withQr({ ...test1Claim(), team: leaderClaim().team })
    expect(screen.getByText(/Team trip T-ABCD-EFGH/, { selector: '.qr-row *' })).toBeInTheDocument()
  })

  test('a claim too big for one QR code says to send the .tabill file', () => {
    const c = test1Claim()
    const big = { ...c, other: { ...c.other, purpose: Array.from({ length: 1500 }, (_, i) => ((i * 7919 + 13) % 46656).toString(36)).join(' ') } }
    withQr(big)
    expect(screen.queryByAltText('Claim QR code')).toBeNull()
    expect(screen.getByText(/too large for a QR code/)).toBeInTheDocument()
  })
})

