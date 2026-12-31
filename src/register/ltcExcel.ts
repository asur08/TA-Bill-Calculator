/** The LTC register as an Excel file (SheetJS, loaded only when exporting). Nothing is sent anywhere. */
import * as XLSX from 'xlsx'
import { formatDate, formatDateTime } from '../rules'
import { LTC_TYPE_NAMES } from '../rules/ltc'
import { downloadBlob } from '../ui/download'
import type { LtcEntry } from './ltcEntry'

const rupees = (p: number) => p / 100
const REGISTER_HEADER = ['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Pay level', 'LTC type', 'Block', 'Half', 'First journey', 'Encashed days', 'Claimed (Rs)', 'Allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)']
const LINES_HEADER = ['Claim ID', 'Item', 'Date', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule']

function sheetOf(aoa: (string | number)[][], moneyColumns: number[], widths: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  for (let r = 1; r < aoa.length; r++) for (const c of moneyColumns) ws[XLSX.utils.encode_cell({ r, c })].z = '0.00'
  ws['!cols'] = widths.map((wch) => ({ wch }))
  return ws
}

export function buildLtcWorkbook(entries: LtcEntry[]): XLSX.WorkBook {
  const register = [REGISTER_HEADER, ...entries.map((e) => [
    e.claimId, formatDateTime(e.passedAt), e.employeeId, e.officerName, e.payLevel, LTC_TYPE_NAMES[e.ltcType], e.block, e.half,
    formatDate(e.firstDate), e.encashedDays, rupees(e.totalClaimed), rupees(e.totalAllowed), rupees(e.advance), rupees(e.netPayable),
  ])]
  const lines = [LINES_HEADER, ...entries.flatMap((e) => e.lines.map((l) => [
    e.claimId, l.label, l.date ? formatDate(l.date) : '', rupees(l.claimed), rupees(l.allowed), l.reason, l.rule,
  ]))]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetOf(register, [10, 11, 12, 13], [20, 17, 12, 22, 9, 22, 11, 6, 13, 9, 14, 14, 12, 14]), 'LTC register')
  XLSX.utils.book_append_sheet(wb, sheetOf(lines, [3, 4], [20, 40, 11, 13, 13, 70, 60]), 'LTC lines')
  return wb
}

export const ltcRegisterFileName = (today: string) => `LTC-register-${today}.xlsx`

export function exportLtcRegister(entries: LtcEntry[], today: string): void {
  const bytes = XLSX.write(buildLtcWorkbook(entries), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  downloadBlob(ltcRegisterFileName(today), new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
