import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test } from 'vitest'
import { PfmsScreen } from './PfmsScreen'
import { DEFAULT_SETTINGS } from '../../rules'
import { journey, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'

const view = (c = test1Claim()) => render(<PfmsScreen claim={c} settings={DEFAULT_SETTINGS} />)

describe('PFMS entry sheet follows the PFMS form', () => {
  test('the same parts, in the same order, with PFMS\'s own headings', () => {
    view()
    expect(screen.getByRole('heading', { level: 2, name: 'PFMS entry sheet' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Claimant Details', 'Claim Details', 'Journey Details', 'Date Of Absence From Place Of Halt On Account Of', 'Daily Allowance On Tour',
      'Uploaded Supporting Document Checklist', 'Certifications', 'Supporting Documents', 'Totals to match',
    ])
  })

  test('there are no Copy buttons: the values are plain text, to select and copy by hand', () => {
    view()
    expect(screen.queryAllByRole('button', { name: /copy/i })).toEqual([])
    expect(screen.getByText('Test Officer')).toBeInTheDocument()
    expect(screen.getByText(/select the value and copy it with Ctrl\+C/i)).toBeInTheDocument()
  })

  test('claimant and claim details, with what has to be chosen or typed in PFMS', () => {
    view()
    expect(screen.getByText('E1001')).toBeInTheDocument()
    expect(screen.getByText('56100')).toBeInTheDocument()
    expect(screen.getByText(/Search Vendor.*Bank Account No\./s)).toBeInTheDocument()
    const claimPart = screen.getByRole('heading', { level: 3, name: 'Claim Details' }).parentElement!
    expect(within(claimPart).getByText('Places to be Visited')).toBeInTheDocument()
    expect(within(claimPart).getByText('Bengaluru')).toBeInTheDocument()
  })

  test('the Yes/No questions are shown with their answers, then the rows that appear when the answer is Yes', () => {
    view()
    const journeyPart = screen.getByRole('heading', { level: 3, name: 'Journey Details' }).parentElement!
    expect(within(journeyPart).getByText('Details of journey(s) performed by the Govt. employee')).toBeInTheDocument()
    expect(within(journeyPart).getByText('Journey 1: Kochi to Bengaluru')).toBeInTheDocument()
    expect(screen.getByText('Whether stay in Hotel/Guest House/Others')).toBeInTheDocument()
    expect(screen.getByText('Travelling Charges at the Camp Station')).toBeInTheDocument()
    expect(screen.getByText('Food charges, if applicable')).toBeInTheDocument()
  })

  test('a value this app does not have (distance not entered) shows a dash and explains itself', () => {
    view()
    expect(screen.getAllByText(/Not entered in this app/).length).toBeGreaterThan(0)
  })

  test('a rail class PFMS does not list shows a warning on the journey', () => {
    view(makeClaim({ journeys: [journey({ travelClass: 'CC', trainType: 'regular' })] }))
    expect(screen.getAllByText(/not in the PFMS list/).length).toBeGreaterThan(0)
  })

  test('the checklist says which boxes to tick and which to leave', () => {
    view()
    const list = screen.getByRole('list', { name: 'Supporting document checklist' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(7)
    expect(items[0]).toHaveTextContent(/Tick.*Ticket/)
    expect(items[2]).toHaveTextContent(/Leave blank.*Boarding pass/)
  })

  test('certifications are listed for the officer to read and tick, the first two required', () => {
    view()
    const list = screen.getByRole('list', { name: 'Certifications' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(7)
    expect(items[0]).toHaveTextContent(/required/i)
    expect(items[2]).not.toHaveTextContent(/required/i)
    expect(screen.getByText(/read each statement and tick the ones that are true for you/i)).toBeInTheDocument()
  })

  test('totals to match, ending with PFMS\'s "Total amount claimed less advance taken"', () => {
    view()
    expect(screen.getByText('Total amount claimed less advance taken')).toBeInTheDocument()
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
    expect(screen.queryByText('Claimant Details')).toBeNull()
  })
})

describe('Supporting Documents: description and file name for each of the five slots', () => {
  test('type the claim reference number and the file names fill in', async () => {
    const user = userEvent.setup()
    view()
    const table = screen.getByRole('table', { name: 'PDF files to upload in PFMS' })
    expect(within(table).getByText('TA bill')).toBeInTheDocument()
    expect(within(table).getByText('Hotel bills')).toBeInTheDocument()
    expect(within(table).getAllByText('CRN_BILL.pdf').length).toBe(1)
    await user.type(screen.getByLabelText('Claim reference number (CRN) from PFMS'), 'ta 2612-0001')
    expect(within(table).getByText('TA2612-0001_BILL.pdf')).toBeInTheDocument()
    expect(within(table).getByText('TA2612-0001_HOTEL.pdf')).toBeInTheDocument()
    expect(screen.getByText(/PDF, up to 2 MB each/)).toBeInTheDocument()
  })

  test('a reference number too long for a 25-character file name is flagged', async () => {
    const user = userEvent.setup()
    view()
    await user.type(screen.getByLabelText('Claim reference number (CRN) from PFMS'), 'ABCDEFGHIJKLMNOPQRSTUVWX')
    expect(screen.getByText(/too long for PFMS's 25-character limit/i)).toBeInTheDocument()
  })
})
