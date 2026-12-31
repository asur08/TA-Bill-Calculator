/** The medical register as an Excel file: every bill, and every line with its reason. Nothing is sent anywhere. */
import * as XLSX from 'xlsx'
import { formatDate, formatDateTime } from '../rules'
import { HOSPITAL_TYPE_NAMES, RELATION_NAMES, SCHEME_NAMES } from '../rules/medical'
import { downloadBlob } from '../ui/download'
import type { MedEntry } from './medEntry'

const rupees = (p: number) => p / 100
const d = (s: string) => (s ? formatDate(s) : '')
const REGISTER_HEADER = ['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Scheme', 'Patient', 'Hospital type', 'City', 'From', 'To', 'Rate list', 'Claimed (Rs)', 'Allowed (Rs)', 'Items pending', 'Net payable (Rs)']
const LINES_HEADER = ['Claim ID', 'Date', 'Bill item', 'CGHS code', 'Qty', 'Claimed (Rs)', 'Rate (Rs)', 'Allowed (Rs)', 'Reason']

function sheetOf(aoa: (string | number)[][], moneyColumns: number[], widths: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  for (let r = 1; r < aoa.length; r++) {
    for (const c of moneyColumns) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })]
      if (cell && typeof cell.v === 'number') cell.z = '0.00'
    }
  }
  ws['!cols'] = widths.map((wch) => ({ wch }))
  return ws
}

export function buildMedWorkbook(entries: MedEntry[]): XLSX.WorkBook {
  const register = [REGISTER_HEADER, ...entries.map((e) => [
    e.claimId, formatDateTime(e.passedAt), e.employeeId, e.officerName, SCHEME_NAMES[e.scheme], RELATION_NAMES[e.patient],
    HOSPITAL_TYPE_NAMES[e.hospitalType], e.city, d(e.from), d(e.to), d(e.rateListDate),
    rupees(e.totalClaimed), rupees(e.totalAllowed), e.pendingCount, rupees(e.netPayable),
  ])]
  const lines = [LINES_HEADER, ...entries.flatMap((e) => e.lines.map((l) => [
    e.claimId, d(l.date), l.label, l.code, l.qty, rupees(l.claimed), l.rate === null ? '' : rupees(l.rate), l.allowed === null ? 'Pending' : rupees(l.allowed), l.reason,
  ]))]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetOf(register, [11, 12, 14], [20, 17, 12, 22, 11, 12, 28, 18, 11, 11, 11, 13, 13, 8, 14]), 'Medical register')
  XLSX.utils.book_append_sheet(wb, sheetOf(lines, [5, 6, 7], [20, 11, 40, 11, 5, 13, 12, 13, 90]), 'Medical lines')
  return wb
}

export const medRegisterFileName = (today: string) => `Medical-register-${today}.xlsx`

export function exportMedRegister(entries: MedEntry[], today: string): void {
  const bytes = XLSX.write(buildMedWorkbook(entries), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  downloadBlob(medRegisterFileName(today), new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
