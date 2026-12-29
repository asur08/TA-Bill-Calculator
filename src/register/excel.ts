/** Export of the register to Excel (SheetJS). Runs in the browser; nothing is sent anywhere. */
import * as XLSX from 'xlsx'
import { formatDate, formatDateTime, formatRupees, officersInRoom, ruleLabel, type HotelStay } from '../rules'
import { downloadBlob } from '../ui/download'
import type { RegisterEntry } from './entry'

const rupees = (p: number) => p / 100
const MONEY_FORMAT = '0.00'

const REGISTER_HEADER = [
  'Claim ID', 'Passed on', 'Employee ID', 'Name', 'Designation', 'Pay level', 'Tour from', 'Tour to',
  'Total claimed (Rs)', 'Total allowed (Rs)', 'Advance (Rs)', 'Net payable (Rs)', 'Warnings', 'Team ID', 'Seat',
]
const LINES_HEADER = ['Claim ID', 'Item', 'Date', 'Claimed (Rs)', 'Allowed (Rs)', 'Reason', 'Rule', 'Room share']

/** '1/2 of bill HB-12, Rs 6,000.00' for a shared room, else blank. */
function roomShare(s: HotelStay | undefined): string {
  if (!s || officersInRoom(s) < 2) return ''
  return `1/${officersInRoom(s)} of bill${s.billNo?.trim() ? ` ${s.billNo.trim()}` : ''}, ${formatRupees(s.amountPaid + (s.gstPaid ?? 0))}`
}

function sheetOf(aoa: (string | number)[][], moneyColumns: number[], widths: number[]): XLSX.WorkSheet {
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  for (let r = 1; r < aoa.length; r++) {
    for (const c of moneyColumns) ws[XLSX.utils.encode_cell({ r, c })].z = MONEY_FORMAT
  }
  ws['!cols'] = widths.map((wch) => ({ wch }))
  return ws
}

export function buildRegisterWorkbook(entries: RegisterEntry[]): XLSX.WorkBook {
  const register = [
    REGISTER_HEADER,
    ...entries.map((e) => [
      e.claimId, formatDateTime(e.passedAt), e.employeeId, e.officerName, e.designation, e.payLevel,
      formatDateTime(e.tourStart), formatDateTime(e.tourEnd),
      rupees(e.totalClaimed), rupees(e.totalAllowed), rupees(e.advance), rupees(e.netPayable), e.warningCount,
      e.claim.team?.id ?? '', e.claim.team?.seat ?? '',
    ]),
  ]
  const lines = [
    LINES_HEADER,
    ...entries.flatMap((e) =>
      e.lines.map((l) => [
        e.claimId, l.label, l.date ? formatDate(l.date) : '', rupees(l.claimed), rupees(l.allowed), l.reason, ruleLabel(l.ruleId),
        l.category === 'hotel' ? roomShare(e.claim.hotelStays.find((s) => `hotel:${s.id}` === l.id)) : '',
      ]),
    ),
  ]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheetOf(register, [8, 9, 10, 11], [20, 17, 12, 22, 18, 9, 17, 17, 16, 16, 12, 16, 9, 14, 6]), 'Register')
  XLSX.utils.book_append_sheet(wb, sheetOf(lines, [3, 4], [20, 40, 11, 13, 13, 70, 60, 30]), 'Lines')
  return wb
}

export const registerFileName = (today: string) => `TA-register-${today}.xlsx`

export function downloadRegister(entries: RegisterEntry[], today: string): void {
  const bytes = XLSX.write(buildRegisterWorkbook(entries), { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
  downloadBlob(
    registerFileName(today),
    new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
  )
}
