/**
 * Hotel bills across the register: the same bill (hotel, city and bill number) claimed by more officers than shared
 * the room, or shares of it adding up to more than the whole bill.
 */
import { formatRupees, officersInRoom, splitShare } from '../rules'
import type { RegisterEntry } from './entry'
import { officerKey } from './overlap'

export interface RoomIssue { kind: 'claimants' | 'shares'; billNo: string; claimIds: string[]; message: string }

const clean = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
const billKey = (no: string) => no.replace(/\s+/g, '').toUpperCase()

/** A bill as far as these checks need it: passed bills, or bills opened in the Checker. */
export type RoomBill = Pick<RegisterEntry, 'claimId' | 'employeeId' | 'officerName' | 'claim'>

export function roomIssues(entries: RoomBill[]): RoomIssue[] {
  const bills = new Map<string, { billNo: string; name: string; claims: { entry: RoomBill; officers: number; amount: number; share: number }[] }>()
  for (const entry of entries) {
    for (const s of entry.claim.hotelStays) {
      if (!s.billNo?.trim()) continue
      const key = `${clean(s.hotelName)}|${clean(s.city)}|${billKey(s.billNo)}`
      const b = bills.get(key) ?? { billNo: s.billNo.trim(), name: `${s.hotelName.trim()}, ${s.city.trim()}`, claims: [] }
      const officers = officersInRoom(s)
      const amount = s.amountPaid + (s.gstPaid ?? 0)
      b.claims.push({ entry, officers, amount, share: splitShare(s.amountPaid, officers) + splitShare(s.gstPaid ?? 0, officers) })
      bills.set(key, b)
    }
  }

  const out: RoomIssue[] = []
  for (const b of bills.values()) {
    // One claim per officer: the same officer's bill passed again is not a second claimant.
    const byOfficer = new Map<string, (typeof b.claims)[number]>()
    for (const c of b.claims) byOfficer.set(officerKey(c.entry), c)
    const claims = [...byOfficer.values()]
    if (claims.length < 2) continue
    const claimIds = claims.map((c) => c.entry.claimId)
    const label = `hotel bill ${b.billNo} (${b.name})`
    const most = Math.max(...claims.map((c) => c.officers))
    if (claims.length > most) {
      out.push({ kind: 'claimants', billNo: b.billNo, claimIds, message: `Hotel bill ${b.billNo} (${b.name}) is claimed by ${claims.length} officers, but at most ${most} shared the room` })
    }
    const bill = Math.max(...claims.map((c) => c.amount))
    const claimed = claims.reduce((sum, c) => sum + c.share, 0)
    // Shares are rounded to the paise: allow 1 paise per officer (and 1 more for the GST share).
    if (claimed > bill + 2 * claims.length) {
      out.push({
        kind: 'shares', billNo: b.billNo, claimIds,
        message: `Claimed shares of ${label} add up to ${Math.round((claimed / bill) * 100)}% of the bill (${formatRupees(claimed)} of ${formatRupees(bill)})`,
      })
    }
  }
  return out
}
