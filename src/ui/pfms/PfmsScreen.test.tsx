import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { PfmsScreen } from './PfmsScreen'
import { DEFAULT_SETTINGS } from '../../rules'
import { journey, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'

let written: string[]
beforeEach(() => { written = [] })
afterEach(() => { Reflect.deleteProperty(navigator, 'clipboard') })

/** userEvent installs its own clipboard when it is set up, so ours goes in after it. */
function typist() {
  const user = userEvent.setup()
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn(async (t: string) => { written.push(t) }) } })
  return user
}

const view = (c = test1Claim()) => render(<PfmsScreen claim={c} settings={DEFAULT_SETTINGS} />)

describe('PFMS entry sheet', () => {
  test('follows the PFMS form: claimant, claim, journeys, absence, daily allowance, documents, totals', () => {
    view()
    expect(screen.getByRole('heading', { level: 2, name: 'PFMS entry sheet' })).toBeInTheDocument()
    for (const h of ['Claimant details', 'Claim details', 'Journey details', 'Date of absence from place of halt', 'Daily allowance on tour', 'Supporting documents', 'Totals to match']) {
      expect(screen.getByRole('heading', { level: 3, name: h })).toBeInTheDocument()
    }
    expect(screen.getByText(/PD code and Vendor code: choose them in PFMS/)).toBeInTheDocument()
  })

  test('each value has its own Copy button that puts just that value on the clipboard', async () => {
    const user = typist()
    view()
    await user.click(screen.getByRole('button', { name: 'Copy Journey 1: Kochi to Bengaluru, Departure date' }))
    expect(written).toEqual(['18/01/2026'])
    expect(screen.getByRole('status')).toHaveTextContent('Copied Departure date')
    await user.click(screen.getByRole('button', { name: 'Copy Hotel 1: Hotel Test, Bengaluru, Daily lodging rate to claim (excluding taxes)' }))
    expect(written.at(-1)).toBe('937.50')
  })

  test('a value this app does not have (distance not entered) shows a dash, explains itself, and cannot be copied', () => {
    view()
    const copy = screen.getByRole('button', { name: 'Copy Journey 1: Kochi to Bengaluru, Distance (km)' })
    expect(copy).toBeDisabled()
    expect(screen.getAllByText(/Not entered in this app/).length).toBeGreaterThan(0)
  })

  test('a rail class PFMS does not list shows a warning on the journey', () => {
    view(makeClaim({ journeys: [journey({ travelClass: 'CC', trainType: 'regular' })] }))
    expect(screen.getAllByText(/not in the PFMS list/).length).toBeGreaterThan(0)
  })

  test('food and taxi amounts, and the totals to match', () => {
    view()
    expect(screen.getByRole('button', { name: 'Copy Food, 19/01/2026' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Copy Totals, Total of the amounts above' })).toBeInTheDocument()
    expect(screen.getByText(/PFMS shows these totals/)).toBeInTheDocument()
  })

  test('with decisions still pending it says not to enter the sheet yet', () => {
    view(level5AirClaim())
    expect(screen.getByRole('status', { name: 'Provisional' })).toHaveTextContent(/1 decision pending.*do not enter/i)
  })

  test('a claim with problems says to fix the form first', () => {
    view(makeClaim())
    expect(screen.getByRole('alert')).toHaveTextContent(/cannot be worked out yet/i)
    expect(screen.getByRole('link', { name: 'Back to the form' })).toBeInTheDocument()
    expect(screen.queryByText('Claimant details')).toBeNull()
  })
})

describe('the five document slots and their file names', () => {
  test('type the claim reference number and the file names fill in; each can be copied', async () => {
    const user = typist()
    view()
    const table = screen.getByRole('table', { name: 'PDF files to upload in PFMS' })
    expect(within(table).getAllByText('CRN_BILL.pdf').length).toBe(1)
    await user.type(screen.getByLabelText('Claim reference number (CRN) from PFMS'), 'ta 2612-0001')
    expect(within(table).getByText('TA2612-0001_BILL.pdf')).toBeInTheDocument()
    expect(within(table).getByText('TA2612-0001_HOTEL.pdf')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy file name TA2612-0001_BILL.pdf' }))
    expect(written).toEqual(['TA2612-0001_BILL.pdf'])
    expect(screen.getByText(/PDF, up to 2 MB each/)).toBeInTheDocument()
  })

  test('a reference number too long for a 25-character file name is flagged', async () => {
    const user = typist()
    view()
    await user.type(screen.getByLabelText('Claim reference number (CRN) from PFMS'), 'ABCDEFGHIJKLMNOPQRSTUVWX')
    expect(screen.getByText(/too long for PFMS's 25-character limit/i)).toBeInTheDocument()
  })
})
