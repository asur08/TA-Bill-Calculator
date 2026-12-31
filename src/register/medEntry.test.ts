import * as XLSX from 'xlsx'
import { describe, expect, test } from 'vitest'
import { medEntryFrom } from './medEntry'
import { medRegisterIssues } from './medChecks'
import { buildMedWorkbook, medRegisterFileName } from './medExcel'
import { calculateMedical, type MedClaim } from '../rules/medical'
import { medItem, referralClaim, testRateBook } from '../rules/medical/fixtures'

const book = testRateBook()
const secret = (o: Partial<MedClaim> = {}) => {
  const c = referralClaim(o)
  return { ...c, patient: { ...c.patient, name: 'QQNAME' }, treatment: { ...c.treatment, diagnosis: 'ZZSECRET', ...(o.treatment ?? {}) } }
}
const entry = (c: MedClaim, at = '2026-06-25T10:00') => medEntryFrom(c, calculateMedical(c, book), at)

describe('the medical register keeps no health details', () => {
  test('the entry has neither the patient name nor the illness', () => {
    const e = entry(secret())
    expect(JSON.stringify(e)).not.toMatch(/QQNAME|ZZSECRET/)
    expect(e).toMatchObject({ claimId: 'MED-TEST-0001', patientRelation: 'spouse', patientAge: 40, hospitalName: 'City Hospital', billNos: ['HB-1'], totalAllowed: 3248100 })
  })

  test('nor does the Excel file', () => {
    const bytes = XLSX.write(buildMedWorkbook([entry(secret())]), { type: 'array', bookType: 'xlsx' })
    const wb = XLSX.read(bytes, { type: 'array' })
    expect(wb.SheetNames).toEqual(['Medical register', 'Medical lines'])
    const all = wb.SheetNames.map((s) => XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n')
    expect(all).not.toMatch(/QQNAME|ZZSECRET/)
    const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Medical register'], { header: 1 })
    expect(rows[0]).toEqual(['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Pay level', 'Patient (relation)', 'Patient age', 'Hospital', 'Admitted', 'Discharged', 'Claimed (Rs)', 'Allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)'])
    expect(rows[1]).toEqual(['MED-TEST-0001', '25.06.2026 10:00', 'E2001', 'R. Pillai', 7, 'Spouse', 40, 'City Hospital, Kochi', '01.06.2026', '05.06.2026', 41650.5, 32481, 0, 32481])
    expect(XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Medical lines'], { header: 1 })[0]).toEqual(['Claim ID', 'Item', 'Code', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule'])
    expect(medRegisterFileName('2026-06-25')).toBe('Medical-register-2026-06-25.xlsx')
  })
})

describe('checks across passed medical bills', () => {
  test('the same hospital bill on two claims', () => {
    const a = entry(referralClaim({ claimId: 'M1' }))
    const b = entry(referralClaim({ claimId: 'M2', officer: { ...referralClaim().officer, employeeId: 'E9', name: 'B. Nair' }, items: [medItem({ billNo: ' hb-1 ' })] }))
    expect(medRegisterIssues([a, b]).map((i) => i.message)).toEqual(['Hospital bill HB-1 (City Hospital) is on two claims: M1, M2'])
  })

  test('overlapping stays for the same patient; none for another officer', () => {
    const t = referralClaim().treatment
    const a = entry(referralClaim({ claimId: 'M1' }))
    const b = entry(referralClaim({ claimId: 'M2', items: [medItem({ billNo: 'HB-2' })], treatment: { ...t, admitted: '2026-06-04', discharged: '2026-06-08' } }))
    expect(medRegisterIssues([a, b]).map((i) => i.message)).toEqual(['R. Pillai: two claims for overlapping stays (M1, M2)'])
    const c = entry(referralClaim({ claimId: 'M3', officer: { ...referralClaim().officer, employeeId: 'E9' }, items: [medItem({ billNo: 'HB-3' })] }))
    expect(medRegisterIssues([a, c])).toEqual([])
  })
})
