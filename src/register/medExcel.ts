/** The medical register as an Excel file. It holds no patient name and no illness. Nothing is sent anywhere. */
import * as XLSX from 'xlsx'
import { formatDate, formatDateTime } from '../rules'
import { PATIENT_NAMES } from '../rules/medical'
import { downloadBlob } from '../ui/download'
import type { MedEntry } from './medEntry'

const rupees = (p: number) => p / 100
const REGISTER_HEADER = ['Claim ID', 'Passed on', 'Employee ID', 'Name', 'Pay level', 'Patient (relation)', 'Patient age', 'Hospital', 'Admitted', 'Discharged', 'Claimed (Rs)', 'Allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)']
const LINES_HEADER = ['Claim ID', 'Item', 'Code', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule']

function sheetOf(aoa: (string | number)[][], moneyColumns: number[], widths: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  for (let r = 1; r < aoa.length; r++) for (const c of moneyColumns) ws[XLSX.utils.encode_cell({ r, c })].z = '0.00'
  ws['!cols'] = widths.map((wch) => ({ wch }))
  return ws
}

export function buildMedWorkbook(entries: MedEntry[]): XLSX.WorkBook {
  const register = [REGISTER_HEADER, ...entries.map((e) => [
    e.claimId, formatDateTime(e.passedAt), e.employeeId, e.officerName, e.payLevel, PATIENT_NAMES[e.patientRelation], e.patientAge,
    `${e.hospitalName}, ${e.hospitalCity}`, e.admitted ? formatDate(e.admitted) : '', e.discharged ? formatDate(e.discharged) : '',
    rupees(e.totalClaimed), rupees(e.totalAllowed), rupees(e.advance), rupees(e.netPayable),
  ])]
  const codeOf = (e: MedEntry, lineId: string) => e.claim.items.find((i) => `item:${i.id}` === lineId)?.code ?? ''
  const lines = [LINES_HEADER, ...entries.flatMap((e) => e.lines.map((l) => [e.claimId, l.label, codeOf(e, l.id), rupees(l.claimed), rupees(l.allowed), l.reason, l.rule]))]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetOf(register, [10, 11, 12, 13], [20, 17, 12, 22, 9, 16, 8, 30, 11, 11, 14, 14, 12, 14]), 'Medical register')
  XLSX.utils.book_append_sheet(wb, sheetOf(lines, [3, 4], [20, 40, 10, 13, 13, 70, 60]), 'Medical lines')
  return wb
}

export const medRegisterFileName = (today: string) => `Medical-register-${today}.xlsx`

export function exportMedRegister(entries: MedEntry[], today: string): void {
  const bytes = XLSX.write(buildMedWorkbook(entries), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  downloadBlob(medRegisterFileName(today), new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
}
