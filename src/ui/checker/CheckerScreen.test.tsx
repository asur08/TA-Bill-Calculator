import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('./scanImage', () => ({ scanImageFile: vi.fn() }))
import { CheckerScreen } from './CheckerScreen'
import { scanImageFile } from './scanImage'
import { encodeBill, snapshotOf, type PrintedSnapshot } from '../../codec/codec'
import { entryFrom } from '../../register/entry'
import { openRegister, type Register } from '../../register/register'
import { applyTeamTrip, calculateClaim, DEFAULT_SETTINGS, teamTripOf, type Claim, type Settings } from '../../rules'
import { journey, leaderClaim, level5AirClaim, makeClaim, test1Claim } from '../../rules/fixtures'

const textFor = (claim: Claim, settings: Settings = DEFAULT_SETTINGS, edit: (s: PrintedSnapshot) => PrintedSnapshot = (s) => s) =>
  encodeBill({ v: 1, claim, printed: edit(snapshotOf(calculateClaim(claim, settings))) })
const openFile = (text: string) =>
  fireEvent.change(screen.getByLabelText('Open a .tabill file'), { target: { files: [new File([text], 'bill.tabill')] } })
const handles: Register[] = []
const freshRegister = () => { const r = openRegister('test-' + Math.random().toString(36).slice(2)); handles.push(r); return r }
const renderChecker = (settings: Settings = DEFAULT_SETTINGS, register: Register = freshRegister()) => render(<CheckerScreen settings={settings} register={register} />)
afterEach(() => { for (const r of handles.splice(0)) r.close() })

beforeEach(() => {
  vi.mocked(scanImageFile).mockReset()
})

describe('three ways to load a bill', () => {
  test('camera, photo and file', () => {
    renderChecker()
    expect(screen.getByRole('button', { name: 'Scan with camera' })).toBeInTheDocument()
    expect(screen.getByLabelText('Scan from a photo')).toBeInTheDocument()
    expect(screen.getByLabelText('Open a .tabill file')).toBeInTheDocument()
  })

  test('the camera button opens the scanner, which explains when there is no camera', async () => {
    renderChecker()
    await userEvent.click(screen.getByRole('button', { name: 'Scan with camera' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Camera needs the page opened over https or on this computer')
  })

  test('a photo of the QR code loads the bill', async () => {
    vi.mocked(scanImageFile).mockResolvedValue(textFor(test1Claim()))
    renderChecker()
    fireEvent.change(screen.getByLabelText('Scan from a photo'), { target: { files: [new File(['x'], 'photo.jpg', { type: 'image/jpeg' })] } })
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
  })

  test('a photo with no QR code says so', async () => {
    vi.mocked(scanImageFile).mockRejectedValue(new Error('No QR code found'))
    renderChecker()
    fireEvent.change(screen.getByLabelText('Scan from a photo'), { target: { files: [new File(['x'], 'photo.jpg', { type: 'image/jpeg' })] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('No QR code was found in this picture')
  })
})

describe('bad files', () => {
  test('an LTC or medical bill says which tab to open it in', async () => {
    renderChecker()
    openFile('LTC1:anything')
    expect(await screen.findByText('This is an LTC bill, not a TA bill. Open it in the LTC tab.')).toBeInTheDocument()
    openFile('MED1:anything')
    expect(await screen.findByText('This is a medical bill, not a TA bill. Open it in the Medical tab.')).toBeInTheDocument()
  })
  test('a file that is not a bill', async () => {
    renderChecker()
    openFile('hello')
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a TA bill/i)
  })
  test('a damaged file says "Could not read this bill"', async () => {
    renderChecker()
    openFile('TAB1:@@@@')
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read this bill')
  })
  test('a file from a newer version', async () => {
    renderChecker()
    openFile('TAB2:abc')
    expect(await screen.findByRole('alert')).toHaveTextContent(/newer version/i)
  })
  test('a bill that reads but cannot be worked out lists the problems and shows no comparison', async () => {
    renderChecker()
    openFile(textFor(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T14:00' })] })))
    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot be worked out/i)
    expect(screen.getByText('Arrival must be after departure')).toBeInTheDocument()
    expect(screen.queryByText('No differences from the printed bill')).toBeNull()
  })
  test('a failed load keeps the bill that was already open', async () => {
    renderChecker()
    openFile(textFor(test1Claim()))
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    openFile('hello')
    await screen.findByRole('alert')
    expect(screen.getByRole('region', { name: 'Result' })).toBeInTheDocument()
  })
})

describe('recalculation and differences', () => {
  test('an untouched bill: recalculated figures and "No differences from the printed bill"', async () => {
    renderChecker()
    openFile(textFor(test1Claim()))
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /TA-TEST-0001/ })).toHaveTextContent('Test Officer')
    const result = screen.getByRole('region', { name: 'Result' })
    expect(within(result).getByText('Rs 5,119.00')).toBeInTheDocument()
  })

  test('a changed printed total shows both amounts', async () => {
    renderChecker()
    openFile(textFor(test1Claim(), DEFAULT_SETTINGS, (s) => ({ ...s, totalAllowed: 600000 })))
    const diff = await screen.findByRole('region', { name: 'Differences from the printed bill' })
    expect(diff).toHaveTextContent('Total allowed')
    expect(diff).toHaveTextContent('Printed Rs 6,000.00')
    expect(diff).toHaveTextContent('Recalculated Rs 5,119.00')
    expect(screen.queryByText('No differences from the printed bill')).toBeNull()
  })

  test('a changed printed line shows its item with both amounts', async () => {
    renderChecker()
    openFile(textFor(test1Claim(), DEFAULT_SETTINGS, (s) => ({ ...s, lines: s.lines.map((l) => (l.id.startsWith('hotel:') ? { ...l, allowed: 240000 } : l)) })))
    const diff = await screen.findByRole('region', { name: 'Differences from the printed bill' })
    expect(diff).toHaveTextContent('Hotel Hotel Test')
    expect(diff).toHaveTextContent('Printed Rs 2,400.00')
    expect(diff).toHaveTextContent('Recalculated Rs 1,875.00')
  })

  test('a different rounding setting is named as a possible reason', async () => {
    renderChecker()
    openFile(textFor(test1Claim(), { ...DEFAULT_SETTINGS, roundTotal: false }))
    const diff = await screen.findByRole('region', { name: 'Differences from the printed bill' })
    expect(diff).toHaveTextContent(/Rounding the total to the rupee/)
  })

  test('the checker recalculates with its own settings', async () => {
    renderChecker({ ...DEFAULT_SETTINGS, roundTotal: false })
    openFile(textFor(test1Claim()))
    await screen.findByRole('region', { name: 'Differences from the printed bill' })
    const result = screen.getByRole('region', { name: 'Result' })
    expect(within(result).queryByText('Rs 5,119.00')).toBeNull()
    expect(within(result).getByText('Rs 5,118.75')).toBeInTheDocument()
  })
})

describe('decisions on flagged items', () => {
  const l5 = () => level5AirClaim()

  test('each flag gets a choice for the checker', async () => {
    renderChecker()
    openFile(textFor(l5()))
    const panel = await screen.findByRole('group', { name: /not allowed in advance/i })
    expect(within(panel).getAllByRole('radio')).toHaveLength(2)
    expect(screen.getByRole('status')).toHaveTextContent('Provisional')
  })

  test('"Restrict to the entitled train fare" allows Rs 2,500 and removes Provisional', async () => {
    renderChecker()
    openFile(textFor(l5()))
    await userEvent.click(await screen.findByRole('radio', { name: /Restrict to the entitled train fare/ }))
    const result = screen.getByRole('region', { name: 'Result' })
    const fareRow = within(result).getAllByRole('row').find((r) => /Fare/.test(r.textContent ?? ''))!
    expect(fareRow).toHaveTextContent('Rs 2,500.00')
    expect(screen.queryByRole('status')).toBeNull()
    expect(screen.getByText('No differences from the printed bill')).toBeInTheDocument()
  })

  test('"Allow the air fare" allows Rs 6,000', async () => {
    renderChecker()
    openFile(textFor(l5()))
    await userEvent.click(await screen.findByRole('radio', { name: /Allow the air fare/ }))
    const result = screen.getByRole('region', { name: 'Result' })
    const fareRow = within(result).getAllByRole('row').find((r) => /Fare/.test(r.textContent ?? ''))!
    expect(within(fareRow).getAllByRole('cell')[2]).toHaveTextContent('Rs 6,000.00')
    expect(screen.queryByRole('status')).toBeNull()
  })

  test('a bill with nothing flagged has no decision panel', async () => {
    renderChecker()
    openFile(textFor(test1Claim()))
    await screen.findByText('No differences from the printed bill')
    expect(screen.queryByRole('radio')).toBeNull()
  })

  test('the checker screen has no Print or officer-form buttons', async () => {
    renderChecker()
    openFile(textFor(test1Claim()))
    await screen.findByText('No differences from the printed bill')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Print' })).toBeNull())
    expect(screen.queryByRole('link', { name: 'Back to the form' })).toBeNull()
  })
})


describe('Pass bill (saves to the register in this browser)', () => {
  const pass = () => screen.findByRole('button', { name: 'Pass bill' })

  test('there is no Pass bill button until a bill is loaded', () => {
    renderChecker()
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
  })

  test('passing a bill saves it in the register and says so', async () => {
    const register = freshRegister()
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor(test1Claim()))
    await userEvent.click(await pass())
    expect(await screen.findByText(/passed on .* and is in the register/i)).toBeInTheDocument()
    const [saved] = await register.list()
    expect(saved).toMatchObject({ claimId: 'TA-TEST-0001', totalAllowed: 511900, employeeId: 'E1001', tourStart: '2026-01-18T14:00' })
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Open the register' })).toHaveAttribute('href', '#/register')
  })

  test('a bill already in the register cannot be passed again', async () => {
    const register = freshRegister()
    const c = test1Claim()
    await register.add(entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor(c))
    expect(await screen.findByText(/passed on 26\.01\.2026 09:00/i)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
    expect(await register.list()).toHaveLength(1)
  })

  test('another bill of the same officer with overlapping dates asks for a confirmation that names it', async () => {
    const register = freshRegister()
    const first = { ...test1Claim(), claimId: 'TA-FIRST' }
    await register.add(entryFrom(first, calculateClaim(first, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor({ ...test1Claim(), claimId: 'TA-SECOND' }))
    await userEvent.click(await pass())
    const panel = await screen.findByRole('alertdialog')
    expect(panel).toHaveTextContent('TA-FIRST')
    expect(panel).toHaveTextContent('overlapping dates')
    expect(panel).toHaveTextContent('18.01.2026 14:00')
    expect(await register.list()).toHaveLength(1)
    await userEvent.click(within(panel).getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(await register.list()).toHaveLength(1)
    await userEvent.click(await pass())
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Pass anyway' }))
    expect(await screen.findByText(/is in the register/i)).toBeInTheDocument()
    expect((await register.list()).map((e) => e.claimId).sort()).toEqual(['TA-FIRST', 'TA-SECOND'])
  })

  test('the same dates for a different officer need no confirmation', async () => {
    const register = freshRegister()
    const first = { ...test1Claim(), claimId: 'TA-FIRST' }
    await register.add(entryFrom(first, calculateClaim(first, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor({ ...test1Claim(), claimId: 'TA-OTHER', officer: { ...test1Claim().officer, employeeId: 'E9999' } }))
    await userEvent.click(await pass())
    expect(await screen.findByText(/is in the register/i)).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  test('undecided flagged items ask for a confirmation before passing', async () => {
    const register = freshRegister()
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor(level5AirClaim()))
    await userEvent.click(await pass())
    const panel = await screen.findByRole('alertdialog')
    expect(panel).toHaveTextContent(/1 flagged item is still undecided/i)
    await userEvent.click(within(panel).getByRole('button', { name: 'Pass anyway' }))
    expect(await screen.findByText(/is in the register/i)).toBeInTheDocument()
    expect((await register.list())[0].totalAllowed).toBe(268800) // fare 2,500 + food 187.50, rounded
  })

  test('once the checker has decided, the bill is passed with those decisions and no confirmation', async () => {
    const register = freshRegister()
    renderChecker(DEFAULT_SETTINGS, register)
    const c = level5AirClaim()
    openFile(textFor(c))
    await userEvent.click(await screen.findByRole('radio', { name: /Allow the air fare/ }))
    await userEvent.click(await pass())
    expect(await screen.findByText(/is in the register/i)).toBeInTheDocument()
    expect(screen.queryByRole('alertdialog')).toBeNull()
    const [saved] = await register.list()
    expect(saved.totalAllowed).toBe(618800) // fare 6,000 + food 187.50, rounded
    expect(saved.decisions).toEqual({ [`${c.journeys[0].id}:L5_AIR`]: 'allow' })
    expect(saved.claim.decisions).toEqual(saved.decisions)
  })

  test('a bill that cannot be worked out cannot be passed', async () => {
    renderChecker()
    openFile(textFor(makeClaim({ journeys: [journey({ departure: '2026-01-20T10:00', arrival: '2026-01-18T14:00' })] })))
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
    expect(screen.getByText(/cannot be passed/i)).toBeInTheDocument()
  })

  test('if the register cannot be written, the checker says so and nothing is claimed as saved', async () => {
    const real = freshRegister()
    const failing: Register = { ...real, add: vi.fn().mockRejectedValue(new Error('disk full')) }
    renderChecker(DEFAULT_SETTINGS, failing)
    openFile(textFor(test1Claim()))
    await userEvent.click(await pass())
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save to the register in this browser')
    expect(screen.queryByText(/is in the register/i)).toBeNull()
    expect(screen.getByRole('button', { name: 'Pass bill' })).toBeInTheDocument()
  })
})

describe('bills that cannot be trusted or that clash with the register', () => {
  test('decisions carried inside a bill are thrown away, the checker is told, and the difference shows', async () => {
    renderChecker()
    const c = level5AirClaim()
    const id = c.journeys[0].id
    const forged = { ...c, decisions: { [`${id}:L5_AIR`]: 'allow' as const } }
    openFile(textFor(forged))
    expect(await screen.findByRole('alert')).toHaveTextContent(/carried 1 decision.*only be made here.*ignored/i)
    const diff = await screen.findByRole('region', { name: 'Differences from the printed bill' })
    expect(diff).toHaveTextContent('Printed Rs 6,000.00')
    expect(diff).toHaveTextContent('Recalculated Rs 2,500.00')
    expect(screen.getByRole('status')).toHaveTextContent('Provisional')
    expect(screen.getByRole('radio', { name: /Allow the air fare/ })).not.toBeChecked()
  })

  test('another bill using a claim ID that is already in the register is named as such and cannot be passed', async () => {
    const register = freshRegister()
    const first = test1Claim()
    await register.add(entryFrom(first, calculateClaim(first, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    const another = { ...first, journeys: [{ ...first.journeys[0], departure: '2026-03-01T09:00', arrival: '2026-03-01T17:00' }], hotelStays: [], localTaxi: [] }
    openFile(textFor(another))
    expect(await screen.findByRole('alert')).toHaveTextContent(/different bill with the claim ID TA-TEST-0001 was already passed on 26\.01\.2026/i)
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
    expect(await register.list()).toHaveLength(1)
  })

  test('a hotel bill already claimed in full by another officer asks for a confirmation that says so', async () => {
    const register = freshRegister()
    const withBill = (id: string, emp: string) => {
      const c = test1Claim()
      return { ...c, claimId: id, officer: { ...c.officer, employeeId: emp, name: emp }, hotelStays: c.hotelStays.map((h) => ({ ...h, billNo: 'HB-12' })) }
    }
    const first = withBill('TA-FIRST', 'E2001')
    await register.add(entryFrom(first, calculateClaim(first, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    openFile(textFor(withBill('TA-SECOND', 'E2002')))
    await userEvent.click(await screen.findByRole('button', { name: 'Pass bill' }))
    const panel = await screen.findByRole('alertdialog')
    expect(panel).toHaveTextContent('Hotel bill HB-12 (Hotel Test, Bengaluru) is claimed by 2 officers, but at most 1 shared the room')
    expect(panel).toHaveTextContent('add up to 200% of the bill')
  })

  test('a tour that starts on the day another one ended asks for a confirmation that names the shared day', async () => {
    const register = freshRegister()
    const first = { ...test1Claim(), claimId: 'TA-FIRST' }
    await register.add(entryFrom(first, calculateClaim(first, DEFAULT_SETTINGS), '2026-01-26T09:00'))
    renderChecker(DEFAULT_SETTINGS, register)
    const later = makeClaim({ claimId: 'TA-LATER', journeys: [journey({ id: 'x', departure: '2026-01-20T18:00', arrival: '2026-01-21T09:00' })] })
    openFile(textFor(later))
    await userEvent.click(await screen.findByRole('button', { name: 'Pass bill' }))
    const panel = await screen.findByRole('alertdialog')
    expect(panel).toHaveTextContent('TA-FIRST')
    expect(panel).toHaveTextContent('shares the calendar day 20.01.2026')
    expect(panel).toHaveTextContent(/Food is paid per calendar day/)
    expect(panel).not.toHaveTextContent('overlapping dates')
  })

  test('the camera is switched off when the screen is no longer shown', async () => {
    const { rerender } = renderChecker()
    await userEvent.click(screen.getByRole('button', { name: 'Scan with camera' }))
    expect(screen.getByRole('alert')).toBeInTheDocument()
    rerender(<CheckerScreen settings={DEFAULT_SETTINGS} register={handles[0]} active={false} />)
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('comparing a team\'s bills', () => {
  const memberText = (seat: number, edit?: (c: Claim) => void) => {
    const c = applyTeamTrip(teamTripOf(leaderClaim()), seat, makeClaim({ claimId: `TA-${seat}`, officer: { name: `Officer ${seat} name`, employeeId: `E${seat}` }, journeys: [], hotelStays: [], localTaxi: [] }))
    c.journeys = c.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 500000, ticketNo: 'PNR-1' }))
    c.hotelStays = c.hotelStays.map((h) => ({ ...h, billAttached: true }))
    edit?.(c)
    return textFor(c)
  }

  test('several bills open at once are grouped by team, side by side, with differences highlighted', async () => {
    renderChecker()
    fireEvent.change(screen.getByLabelText('Open several .tabill files'), {
      target: {
        files: [
          new File([memberText(1)], 'a.tabill'),
          new File([memberText(2, (c) => { c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' } })], 'b.tabill'),
          new File(['nonsense'], 'c.tabill'),
        ],
      },
    })
    const table = await screen.findByRole('table', { name: 'Team trip T-ABCD-EFGH' })
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent)
    expect(headers).toEqual(['Journey or room', 'Officer 1: Officer 1 name (TA-1)', 'Officer 2: Officer 2 name (TA-2)'])
    const flight = within(table).getAllByRole('row').find((r) => r.textContent!.startsWith('Kochi to Delhi'))!
    const cells = within(flight).getAllByRole('cell')
    expect(cells[0]).not.toHaveClass('differs')
    expect(cells[1]).toHaveClass('differs')
    expect(cells[1]).toHaveTextContent('differs from team trip')
    expect(screen.getByText('c.tabill: this file is not a TA bill or is damaged.')).toBeInTheDocument()
  })
})

