import { render, screen, within } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PrintableBill } from './PrintableBill'
import { calculateClaim, DEFAULT_SETTINGS, ENGINE_VERSION, RATES_VERSION, type Claim } from '../../rules'
import { journey, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'

const bill = (c: Claim, qrText: string | null = 'TAB1:abc', fileName = 'TA-E1001-2026-01-18.tabill') =>
  render(<PrintableBill claim={c} result={calculateClaim(c, DEFAULT_SETTINGS)} qrText={qrText} fileName={fileName} />)

describe('PrintableBill', () => {
  test('is the one element used for paper', () => {
    const { container } = bill(test1Claim())
    expect(container.querySelector('.printable-bill')).not.toBeNull()
  })

  test('with a QR text it shows the QR image', () => {
    bill(test1Claim())
    const img = screen.getByAltText('Claim QR code') as HTMLImageElement
    expect(img.src.startsWith('data:image/svg+xml')).toBe(true)
  })

  test('with no QR text it tells the reader to submit the file, by name', () => {
    bill(test1Claim(), null)
    expect(screen.queryByAltText('Claim QR code')).toBeNull()
    expect(screen.getByText(/Claim too large for a QR code/)).toHaveTextContent('TA-E1001-2026-01-18.tabill')
  })

  test('always carries the OM para 4 footnote', () => {
    bill(test1Claim())
    expect(screen.getByText(/OM para 4/)).toHaveTextContent('This calculator does not apply that protection; checker to confirm if relevant.')
    bill(test1Claim(), null)
    expect(screen.getAllByText(/OM para 4/)).toHaveLength(2)
  })

  test('shows the officer, the claim ID and the versions used', () => {
    bill(test1Claim())
    expect(screen.getAllByText(/Test Officer/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/TA-TEST-0001/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(new RegExp(`Calculation ${ENGINE_VERSION.replace(/\./g, '\\.')}`)).length).toBeGreaterThan(0)
    expect(screen.getAllByText(new RegExp(RATES_VERSION)).length).toBeGreaterThan(0)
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
    expect(within(partB).getByAltText('Claim QR code')).toBeInTheDocument()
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
