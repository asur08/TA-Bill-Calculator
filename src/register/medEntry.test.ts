import * as XLSX from 'xlsx'
import { describe, expect, test } from 'vitest'
import { medEntryFrom } from './medEntry'
import { medRegisterIssues } from './medChecks'
import { buildMedWorkbook, medRegisterFileName } from './medExcel'
import { calculateMedical, type MedClaim } from '../rules/medical'
import { cghsItem, medClaim, realBook } from '../rules/medical/fixtures'

const entry = (c: MedClaim, at = '2026-06-25T10:00') => medEntryFrom(c, calculateMedical(c, realBook), at)

describe('the medical register', () => {
  test('the same code on the same date in two passed bills is flagged', () => {
    const a = entry(medClaim({ claimId: 'M1' }))
    const b = entry(medClaim({ claimId: 'M2', items: [cghsItem('AG001', 6000000), cghsItem('CN001', 35000)] }))
    expect(medRegisterIssues([a, b]).map((i) => i.message)).toEqual(['R. Pillai: AG001 on 01.06.2026 is claimed in M1 and M2'])
    const other = entry(medClaim({ claimId: 'M3', officer: { ...medClaim().officer, employeeId: 'E9', name: 'B. Nair' } }))
    expect(medRegisterIssues([a, other])).toEqual([])
  })

  test('the Excel file has every line with its reason', () => {
    const wb = XLSX.read(XLSX.write(buildMedWorkbook([entry(medClaim({ items: [cghsItem('AG001', 6000000), cghsItem('IMAG01U100', 900000)] }))]), { type: 'array', bookType: 'xlsx' }), { type: 'array' })
    expect(wb.SheetNames).toEqual(['Medical register', 'Medical lines'])
    const reg = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Medical register'], { header: 1 })
    expect(reg[0]).toEqual(['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Scheme', 'Patient', 'Hospital type', 'City', 'From', 'To', 'Rate list', 'Claimed (Rs)', 'Allowed (Rs)', 'Items pending', 'Net payable (Rs)'])
    expect(reg[1]).toEqual(['MED-TEST-0001', '25.06.2026 10:00', 'E2001', 'R. Pillai', 'CGHS card', 'Spouse', 'CGHS-listed, NABH', 'Kochi', '01.06.2026', '05.06.2026', '13.10.2025', 69000, 47700, 1, 47700])
    const lines = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Medical lines'], { header: 1 })
    expect(lines[0]).toEqual(['Claim ID', 'Date', 'Bill item', 'CGHS code', 'Qty', 'Claimed (Rs)', 'Rate (Rs)', 'Allowed (Rs)', 'Reason'])
    expect(lines[2]).toEqual(['MED-TEST-0001', '01.06.2026', 'Cost of the Simple Mesh', 'IMAG01U100', 1, 9000, '', 'Pending', 'Unlisted in the CGHS list: needs checker decision'])
    expect(medRegisterFileName('2026-06-25')).toBe('Medical-register-2026-06-25.xlsx')
  })
})
