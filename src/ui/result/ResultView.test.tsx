import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { ResultView } from './ResultView'
import { readBlob } from '../readBlob'
import { decodeBill } from '../../codec/codec'
import { calculateClaim, DEFAULT_SETTINGS, type Claim } from '../../rules'
import { level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'

const view = (c: Claim, settings = DEFAULT_SETTINGS) => render(<ResultView claim={c} result={calculateClaim(c, settings)} />)
const row = (re: RegExp) => screen.getAllByRole('row').find((r) => re.test(r.textContent ?? ''))!

afterEach(() => vi.restoreAllMocks())

describe('amounts', () => {
  test('spec test 1 shows the exact total Rs 5,118.75 and the rounded total Rs 5,119.00', () => {
    view(test1Claim())
    expect(screen.getByText('Rs 5,118.75')).toBeInTheDocument()
    expect(screen.getByText('Rs 5,119.00')).toBeInTheDocument()
  })

  test('each line shows what was claimed, what is allowed, the reason and the rule it applies', () => {
    view(test1Claim())
    const food = row(/Food 18\.01\.2026/)
    expect(food).toHaveTextContent('Rs 700.00')
    expect(food).toHaveTextContent('70%')
    expect(food).toHaveTextContent('Food slab')
    expect(food).toHaveTextContent('DoE OM 19030/1/2017-E.IV dt 13.07.2017')
    expect(food).toHaveTextContent('para 2 E(iv), E(v)')
    const hotel = row(/Hotel Test/)
    expect(hotel).toHaveTextContent('Rs 2,400.00')
    expect(hotel).toHaveTextContent('Rs 1,875.00')
    expect(hotel).toHaveTextContent('may self-certify')
  })

  test('rounding switched off shows one total only', () => {
    view(test1Claim(), { ...DEFAULT_SETTINGS, roundTotal: false })
    expect(screen.getByText('Rs 5,118.75')).toBeInTheDocument()
    expect(screen.queryByText('Rs 5,119.00')).toBeNull()
  })

  test('an advance is taken off, and a negative net says the officer owes the difference', () => {
    const c = test1Claim()
    view({ ...c, other: { ...c.other, advance: 300000 } })
    expect(screen.getByText('Advance taken')).toBeInTheDocument()
    expect(screen.getByText('Rs 3,000.00')).toBeInTheDocument()
    expect(screen.getByText('Net payable to the officer')).toBeInTheDocument()
    expect(screen.getByText('Rs 2,119.00')).toBeInTheDocument()
  })

  test('an advance bigger than the bill shows a refund due from the officer', () => {
    const c = test1Claim()
    view({ ...c, other: { ...c.other, advance: 600000 } })
    expect(screen.getByText('Refund due from the officer')).toBeInTheDocument()
    expect(screen.getByText('Rs 881.00')).toBeInTheDocument()
  })
})

describe('decisions and the provisional banner', () => {
  test('Level 5 flying without permission shows both figures, a pending decision and a Provisional banner', () => {
    view(level5AirClaim())
    expect(screen.getByRole('status')).toHaveTextContent('Provisional — 1 decision pending')
    const flags = screen.getByRole('region', { name: 'Decisions needed' })
    expect(flags).toHaveTextContent('Rs 6,000.00')
    expect(flags).toHaveTextContent('Rs 2,500.00')
    expect(flags).toHaveTextContent('Pending decision')
  })

  test('once decided there is no banner and the decision is shown', () => {
    const c = level5AirClaim()
    view({ ...c, decisions: { [`${c.journeys[0].id}:L5_AIR`]: 'restrict' } })
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByRole('region', { name: 'Decisions needed' })).toHaveTextContent(/Decided/)
  })

  test('a claim with nothing to decide has no decisions section', () => {
    view(test1Claim())
    expect(screen.queryByRole('region', { name: 'Decisions needed' })).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })
})

describe('warnings and documents', () => {
  test('warnings are listed in plain words', () => {
    const c = test1Claim()
    view({ ...c, other: { ...c.other, leaveCombined: true } })
    expect(within(screen.getByRole('region', { name: 'Warnings' })).getByText('Leave combined with tour — needs a manual decision')).toBeInTheDocument()
  })

  test('the documents to attach are listed', () => {
    view(test1Claim())
    const docs = screen.getByRole('region', { name: 'Documents to attach' })
    expect(docs).toHaveTextContent('Hotel self-certificate')
    expect(docs).toHaveTextContent('Taxi self-certificate')
    expect(within(docs).getAllByRole('listitem').length).toBeGreaterThan(3)
  })

  test('a claim with no warnings says so', () => {
    view(test1Claim())
    expect(screen.getByRole('region', { name: 'Warnings' })).toHaveTextContent('No warnings')
  })
})

describe('print and download', () => {
  test('Print opens the browser print dialog', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    view(test1Claim())
    await userEvent.click(screen.getByRole('button', { name: 'Print' }))
    expect(print).toHaveBeenCalledTimes(1)
  })

  test('Download PDF opens the print window with the file named after the officer and the tour, then puts the title back', async () => {
    let titleWhilePrinting = ''
    const print = vi.spyOn(window, 'print').mockImplementation(() => { titleWhilePrinting = document.title })
    document.title = 'TA Bill Calculator'
    view(test1Claim())
    await userEvent.click(screen.getByRole('button', { name: 'Download PDF' }))
    expect(print).toHaveBeenCalledTimes(1)
    expect(titleWhilePrinting).toBe('TA Bill - Test Officer - 18.01.2026')
    expect(document.title).toBe('TA Bill Calculator')
    expect(screen.getByText(/choose "Save as PDF"/)).toBeInTheDocument()
  })

  test('tells the officer what to do if their browser still prints a date and web address on the page', () => {
    view(test1Claim())
    expect(screen.getByText(/still shows a date and web address.*untick "Headers and footers".*"Margins" to "Default"/)).toBeInTheDocument()
  })

  test('a link to the PFMS entry sheet sits with the buttons', () => {
    view(test1Claim())
    expect(screen.getByRole('link', { name: 'PFMS entry sheet' })).toHaveAttribute('href', '#/pfms')
  })

  test('Print uses the same name, in case the officer saves the PDF from there', async () => {
    let titleWhilePrinting = ''
    vi.spyOn(window, 'print').mockImplementation(() => { titleWhilePrinting = document.title })
    view(test1Claim())
    await userEvent.click(screen.getByRole('button', { name: 'Print' }))
    expect(titleWhilePrinting).toBe('TA Bill - Test Officer - 18.01.2026')
  })

  test('Download .tabill saves the whole claim under the right name', async () => {
    let blob: Blob | undefined
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => { blob = b; return 'blob:x' } })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    let name = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download })
    view(test1Claim())
    await userEvent.click(screen.getByRole('button', { name: 'Download .tabill' }))
    expect(name).toBe('TA-E1001-2026-01-18.tabill')
    const back = decodeBill(await readBlob(blob!))
    expect(back.ok && back.payload.claim).toEqual(test1Claim())
  })

  test('says to hand in the .tabill file with the printed bill, for the accounts section to check', () => {
    view(test1Claim())
    expect(screen.getByText(/Download the \.tabill file and give it to the accounts section with the printed bill/)).toBeInTheDocument()
    expect(screen.queryByText(/QR code/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Print' })).toHaveClass('primary')
  })
})

describe('a claim with problems', () => {
  test('shows the problems and no amounts', () => {
    view(makeClaim())
    expect(screen.getByRole('alert')).toHaveTextContent(/cannot be worked out/i)
    expect(screen.getByText('Add at least one journey')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Print' })).toBeNull()
  })
})

describe('shared by the officer and checker screens', () => {
  test('the whole result is one region named Result', () => {
    view(test1Claim())
    expect(screen.getByRole('region', { name: 'Result' })).toBeInTheDocument()
  })

  test('showActions={false} leaves out Print, Download, the QR note and the link back to the form', () => {
    const c = test1Claim()
    render(<ResultView claim={c} result={calculateClaim(c, DEFAULT_SETTINGS)} showActions={false} />)
    expect(screen.queryByRole('button', { name: 'Print' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Download .tabill' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Back to the form' })).toBeNull()
    expect(screen.queryByText(/QR code/)).toBeNull()
    expect(screen.getByText('Rs 5,119.00')).toBeInTheDocument()
  })

  test('with problems and showActions={false} there is no link back either', () => {
    const c = makeClaim()
    render(<ResultView claim={c} result={calculateClaim(c, DEFAULT_SETTINGS)} showActions={false} />)
    expect(screen.queryByRole('link', { name: 'Back to the form' })).toBeNull()
  })
})
