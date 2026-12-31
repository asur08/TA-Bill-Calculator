import * as XLSX from 'xlsx'
import { describe, expect, test } from 'vitest'
import { buildLtcWorkbook, ltcRegisterFileName } from './ltcExcel'
import { ltcEntryFrom } from './ltcEntry'
import { calculateLtc } from '../rules/ltc'
import { ltcHomeTownClaim } from '../rules/ltc/fixtures'

const entry = () => ltcEntryFrom(ltcHomeTownClaim(), calculateLtc(ltcHomeTownClaim()), '2026-05-25T11:00')
const read = () => XLSX.read(XLSX.write(buildLtcWorkbook([entry()]), { type: 'array', bookType: 'xlsx' }), { type: 'array' })
const rows = (wb: XLSX.WorkBook, s: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[s], { header: 1 })

describe('LTC register in Excel', () => {
  test('two sheets with their headers, and money as numbers', () => {
    const wb = read()
    expect(wb.SheetNames).toEqual(['LTC register', 'LTC lines'])
    expect(rows(wb, 'LTC register')[0]).toEqual(['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Pay level', 'LTC type', 'Block', 'Half', 'First journey', 'Encashed days', 'Claimed (Rs)', 'Allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)'])
    expect(rows(wb, 'LTC register')[1]).toEqual(['LTC-TEST-0001', '25.05.2026 11:00', 'E2001', 'R. Pillai', 7, 'Home town', '2026–2029', 1, '02.05.2026', 10, 36567.33, 36567, 0, 36567])
    expect(rows(wb, 'LTC lines')[0]).toEqual(['Claim ID', 'Item', 'Date', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule'])
    expect(rows(wb, 'LTC lines')).toHaveLength(4)
    expect(wb.Sheets['LTC register'].L2.t).toBe('n')
  })

  test('file name', () => {
    expect(ltcRegisterFileName('2026-05-25')).toBe('LTC-register-2026-05-25.xlsx')
  })
})
