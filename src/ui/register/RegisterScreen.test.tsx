import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as XLSX from 'xlsx'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { RegisterScreen } from './RegisterScreen'
import { entryFrom, type RegisterEntry } from '../../register/entry'
import { openRegister, type Register } from '../../register/register'
import { applyTeamTrip, calculateClaim, DEFAULT_SETTINGS, teamTripOf, type Claim } from '../../rules'
import { journey, leaderClaim, makeClaim, test1Claim } from '../../rules/fixtures'

const handles: Register[] = []
const freshRegister = () => { const r = openRegister('test-' + Math.random().toString(36).slice(2)); handles.push(r); return r }
const entryOf = (c: Claim, at: string): RegisterEntry => entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), at)
afterEach(() => { for (const r of handles.splice(0)) r.close(); vi.restoreAllMocks() })

describe('RegisterScreen', () => {
  test('an empty register says so and cannot be exported', async () => {
    render(<RegisterScreen register={freshRegister()} />)
    expect(await screen.findByText('No bills have been passed in this browser yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Export to Excel' })).toBeDisabled()
  })

  test('lists passed bills newest first with officer, tour, allowed amount and warnings', async () => {
    const register = freshRegister()
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-OLD' }, '2026-01-26T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-NEW', officer: { ...test1Claim().officer, name: 'B. Menon', employeeId: 'E2002' } }, '2026-02-02T10:15'))
    render(<RegisterScreen register={register} />)
    const table = await screen.findByRole('table', { name: 'Passed bills' })
    const rows = within(table).getAllByRole('row').slice(1)
    expect(rows).toHaveLength(2)
    expect(rows[0]).toHaveTextContent('TA-NEW')
    expect(rows[0]).toHaveTextContent('B. Menon')
    expect(rows[0]).toHaveTextContent('02.02.2026 10:15')
    expect(rows[0]).toHaveTextContent('18.01.2026 14:00')
    expect(rows[0]).toHaveTextContent('Rs 5,119.00')
    expect(rows[1]).toHaveTextContent('TA-OLD')
  })

  test('an officer with an employee ID is shown with it; one without shows the name only', async () => {
    const register = freshRegister()
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-ID' }, '2026-01-26T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-NOID', officer: { ...test1Claim().officer, name: 'B. Menon', employeeId: '' } }, '2026-02-02T10:15'))
    render(<RegisterScreen register={register} />)
    const rows = within(await screen.findByRole('table', { name: 'Passed bills' })).getAllByRole('row').slice(1)
    expect(rows[0]).toHaveTextContent(/^.*B\. Menon(?! \()/)
    expect(rows[0]).not.toHaveTextContent('()')
    expect(rows[1]).toHaveTextContent('Test Officer (E1001)')
  })

  test('bills of the same officer with overlapping dates are marked in the list', async () => {
    const register = freshRegister()
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-A' }, '2026-01-26T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-B' }, '2026-02-02T10:15'))
    await register.add(entryOf(makeClaim({ claimId: 'TA-C', officer: { employeeId: 'E1001' }, journeys: [journey({ departure: '2026-03-01T09:00', arrival: '2026-03-01T17:00' })] }), '2026-03-02T10:15'))
    render(<RegisterScreen register={register} />)
    const table = await screen.findByRole('table', { name: 'Passed bills' })
    const row = (id: string) => within(table).getAllByRole('row').find((r) => within(r).queryAllByRole('cell')[1]?.textContent === id)!
    expect(row('TA-A')).toHaveTextContent('Overlaps with TA-B')
    expect(row('TA-B')).toHaveTextContent('Overlaps with TA-A')
    expect(row('TA-C')).not.toHaveTextContent('Overlaps')
  })

  test('a hotel bill claimed by more officers than shared the room is warned above the list and marked', async () => {
    const register = freshRegister()
    const withBill = (id: string, emp: string) => {
      const c = test1Claim()
      return { ...c, claimId: id, officer: { ...c.officer, employeeId: emp }, hotelStays: c.hotelStays.map((h) => ({ ...h, billNo: 'HB-12' })) }
    }
    await register.add(entryOf(withBill('TA-A', 'E1'), '2026-01-26T09:00'))
    await register.add(entryOf(withBill('TA-B', 'E2'), '2026-01-27T09:00'))
    render(<RegisterScreen register={register} />)
    const box = await screen.findByRole('region', { name: 'Hotel bills to check' })
    expect(box).toHaveTextContent('Hotel bill HB-12 (Hotel Test, Bengaluru) is claimed by 2 officers, but at most 1 shared the room: TA-B, TA-A')
    const table = screen.getByRole('table', { name: 'Passed bills' })
    expect(within(table).getAllByText('Hotel bill HB-12 also claimed by another officer')).toHaveLength(2)
  })

  test('passed bills of one team trip are shown side by side under Team trips', async () => {
    const register = freshRegister()
    const lead = leaderClaim()
    lead.claimId = 'TA-L'
    lead.team!.base = teamTripOf(lead)
    await register.add(entryOf(lead, '2026-02-10T09:00'))
    const m = applyTeamTrip(lead.team!.base, 2, makeClaim({ claimId: 'TA-M', officer: { name: 'Member', employeeId: 'E77' }, journeys: [], hotelStays: [], localTaxi: [] }))
    m.journeys = m.journeys.map((j) => ({ ...j, travelClass: j.mode === 'air' ? 'economy' : '3AC', farePaid: 400000 }))
    await register.add(entryOf(m, '2026-02-11T09:00'))
    await register.add(entryOf(test1Claim(), '2026-02-12T09:00'))
    render(<RegisterScreen register={register} />)
    const table = await screen.findByRole('table', { name: 'Team trip T-ABCD-EFGH' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Journey or room', 'Officer 1: Asha Menon (TA-L)', 'Officer 2: Member (TA-M)'])
  })

  test('tours that share a calendar day without overlapping are noted too', async () => {
    const register = freshRegister()
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-A' }, '2026-01-26T09:00'))
    await register.add(entryOf(makeClaim({ claimId: 'TA-B', officer: { employeeId: 'E1001' }, journeys: [journey({ id: 'x', departure: '2026-01-20T18:00', arrival: '2026-01-21T09:00' })] }), '2026-02-02T10:15'))
    render(<RegisterScreen register={register} />)
    const table = await screen.findByRole('table', { name: 'Passed bills' })
    const row = (id: string) => within(table).getAllByRole('row').find((r) => within(r).queryAllByRole('cell')[1]?.textContent === id)!
    expect(row('TA-A')).toHaveTextContent('Shares a day with TA-B')
    expect(row('TA-B')).toHaveTextContent('Shares a day with TA-A')
    expect(row('TA-A')).not.toHaveTextContent('Overlaps')
  })

  test('Export to Excel saves the register as a workbook', async () => {
    const register = freshRegister()
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-A' }, '2026-01-26T09:00'))
    await register.add(entryOf({ ...test1Claim(), claimId: 'TA-B', officer: { ...test1Claim().officer, employeeId: 'E2002' } }, '2026-02-02T10:15'))
    let blob: Blob | undefined
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => { blob = b; return 'blob:x' } })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    let name = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download })
    render(<RegisterScreen register={register} />)
    await screen.findByRole('table', { name: 'Passed bills' })
    await userEvent.click(screen.getByRole('button', { name: 'Export to Excel' }))
    await waitFor(() => expect(blob).toBeDefined())
    expect(name).toMatch(/^TA-register-\d{4}-\d{2}-\d{2}\.xlsx$/)
    const bytes = await new Promise<ArrayBuffer>((res) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.readAsArrayBuffer(blob!) })
    const wb = XLSX.read(bytes, { type: 'array' })
    expect(XLSX.utils.sheet_to_json<string[]>(wb.Sheets.Register, { header: 1 }).slice(1).map((r) => r[0])).toEqual(['TA-B', 'TA-A'])
  })

  test('a register that cannot be read says so', async () => {
    const broken: Register = { add: vi.fn(), get: vi.fn(), close: vi.fn(), list: vi.fn().mockRejectedValue(new Error('blocked')) }
    render(<RegisterScreen register={broken} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not read the register in this browser')
  })
})
