import * as XLSX from 'xlsx'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { buildRegisterWorkbook, downloadRegister, registerFileName } from './excel'
import { entryFrom, type RegisterEntry } from './entry'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { leaderClaim, test1Claim } from '../rules/fixtures'
import type { Claim } from '../rules'

const entryOf = (c: Claim, at = '2026-01-25T10:30'): RegisterEntry => entryFrom(c, calculateClaim(c, DEFAULT_SETTINGS), at)
/** Write the workbook out and read it back, the way Excel would see the file. */
const roundTrip = (entries: RegisterEntry[]) => {
  const bytes = XLSX.write(buildRegisterWorkbook(entries), { type: 'array', bookType: 'xlsx' })
  return XLSX.read(bytes, { type: 'array', cellNF: true })
}
const rows = (wb: XLSX.WorkBook, sheet: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[sheet], { header: 1 })

afterEach(() => vi.restoreAllMocks())

describe('the Register sheet', () => {
  test('has the two sheets and the expected header row', () => {
    const wb = roundTrip([entryOf(test1Claim())])
    expect(wb.SheetNames).toEqual(['Register', 'Lines'])
    expect(rows(wb, 'Register')[0]).toEqual([
      'Claim ID', 'Passed on', 'Employee ID', 'Name', 'Designation', 'Pay level', 'Tour from', 'Tour to',
      'Total claimed (Rs)', 'Total allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)', 'Warnings', 'Team ID', 'Seat',
    ])
  })

  test('a team member\'s bill has the team ID and seat; others leave them blank', () => {
    const wb = roundTrip([entryOf({ ...test1Claim(), claimId: 'TA-TEAM', team: leaderClaim().team }), entryOf(test1Claim())])
    const [, team, solo] = rows(wb, 'Register')
    expect(team.slice(13)).toEqual(['T-ABCD-EFGH', 1])
    expect(solo.slice(13).filter((x) => x !== undefined && x !== '')).toEqual([])
  })

  test('spec test 1: one row, with Rs 5119 in the allowed column as a number', () => {
    const wb = roundTrip([entryOf(test1Claim())])
    const [, row] = rows(wb, 'Register')
    expect(row).toEqual(['TA-TEST-0001', '25.01.2026 10:30', 'E1001', 'Test Officer', 'Superintendent', 7, '18.01.2026 14:00', '20.01.2026 10:00', 5700, 5119, 0, 5119, expect.any(Number), '', ''])
    expect(wb.Sheets.Register.J2.t).toBe('n')
    expect(wb.Sheets.Register.J2.v).toBe(5119)
  })

  test('rupee columns are numbers shown with 2 decimals; paise are kept', () => {
    const wb = roundTrip([entryOf(test1Claim())])
    expect(wb.Sheets.Register.I2.z).toBe('0.00')
    const c = test1Claim()
    c.localTaxi[0].amount = 12345
    const wb2 = roundTrip([entryOf(c)])
    const linesSheet = rows(wb2, 'Lines')
    expect(linesSheet.find((r) => String(r[1]).startsWith('Local taxi 18.01.2026'))![3]).toBe(123.45)
  })

  test('one row per passed bill, in the order given', () => {
    const wb = roundTrip([entryOf({ ...test1Claim(), claimId: 'B-2' }), entryOf({ ...test1Claim(), claimId: 'B-1' })])
    expect(rows(wb, 'Register').slice(1).map((r) => r[0])).toEqual(['B-2', 'B-1'])
  })

  test('an empty register still gives a sheet with headers only', () => {
    const wb = roundTrip([])
    expect(rows(wb, 'Register')).toHaveLength(1)
    expect(rows(wb, 'Lines')).toHaveLength(1)
  })

  test('text that looks like a formula stays text', () => {
    const c = test1Claim()
    c.officer.name = '=HYPERLINK("http://example.com")'
    const wb = roundTrip([entryOf(c)])
    expect(wb.Sheets.Register.D2.t).toBe('s')
    expect(wb.Sheets.Register.D2.f).toBeUndefined()
  })
})

describe('the Lines sheet', () => {
  test('one row per line with the claim ID, item, date, amounts, reason and rule', () => {
    const wb = roundTrip([entryOf(test1Claim())])
    const lines = rows(wb, 'Lines')
    expect(lines[0]).toEqual(['Claim ID', 'Item', 'Date', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule', 'Room share'])
    expect(lines).toHaveLength(1 + 9)
    const hotel = lines.find((r) => String(r[1]).startsWith('Hotel'))!
    expect(hotel[0]).toBe('TA-TEST-0001')
    expect(hotel[2]).toBe('18.01.2026')
    expect(hotel.slice(3, 5)).toEqual([2400, 1875])
    expect(String(hotel[5])).toMatch(/2 nights × limit/)
    expect(String(hotel[6])).toBe('Hotel limit — DoE OM 19030/1/2017-E.IV dt 13.07.2017, para 2 E(i), E(ii)')
  })

  test('a shared room\'s line says whose share it is: 1/2 of bill HB-12, Rs 2,400.00', () => {
    const c = test1Claim()
    c.hotelStays[0] = { ...c.hotelStays[0], billNo: 'HB-12', roomOfficers: 2 }
    const hotel = rows(roundTrip([entryOf(c)]), 'Lines').find((r) => String(r[1]).startsWith('Hotel'))!
    expect(hotel[7]).toBe('1/2 of bill HB-12, Rs 2,400.00')
    const fare = rows(roundTrip([entryOf(c)]), 'Lines').find((r) => String(r[1]).startsWith('Fare'))!
    expect(fare[7] ?? '').toBe('')
  })

  test('the lines are the ones passed, not recalculated later', () => {
    const e = entryOf(test1Claim())
    e.lines = e.lines.map((l) => (l.id === 'hotel:h1' ? { ...l, allowed: 100000 } : l))
    const hotel = rows(roundTrip([e]), 'Lines').find((r) => String(r[1]).startsWith('Hotel'))!
    expect(hotel[4]).toBe(1000)
  })
})

describe('file name and download', () => {
  test('TA-register-<date>.xlsx', () => {
    expect(registerFileName('2026-02-01')).toBe('TA-register-2026-02-01.xlsx')
  })

  test('downloadRegister saves a real .xlsx workbook through a temporary link', async () => {
    let blob: Blob | undefined
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => { blob = b; return 'blob:xlsx' } })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
    let name = ''
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download })
    downloadRegister([entryOf(test1Claim())], '2026-02-01')
    expect(name).toBe('TA-register-2026-02-01.xlsx')
    expect(blob!.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    const bytes = await new Promise<ArrayBuffer>((res) => { const r = new FileReader(); r.onload = () => res(r.result as ArrayBuffer); r.readAsArrayBuffer(blob!) })
    const wb = XLSX.read(bytes, { type: 'array' })
    expect(wb.SheetNames).toEqual(['Register', 'Lines'])
    expect(wb.Sheets.Register.J2.v).toBe(5119)
  })
})
