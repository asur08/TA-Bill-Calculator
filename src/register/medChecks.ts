/** Checks across passed medical bills: the same hospital bill twice, and overlapping stays for one patient. */
import type { MedEntry } from './medEntry'

const norm = (s: string) => s.trim().toUpperCase()
const pairs = <T>(xs: T[]) => xs.flatMap((a, i) => xs.slice(i + 1).map((b) => [a, b] as const))

export function medRegisterIssues(entries: MedEntry[]): { claimIds: string[]; message: string }[] {
  const out: { claimIds: string[]; message: string }[] = []
  const byBill = new Map<string, { bill: string; hospital: string; ids: string[] }>()
  for (const e of entries) {
    for (const b of e.billNos) {
      const key = `${norm(e.hospitalName)}|${norm(b)}`
      const hit = byBill.get(key) ?? { bill: norm(b), hospital: e.hospitalName.trim(), ids: [] }
      if (!hit.ids.includes(e.claimId)) hit.ids.push(e.claimId)
      byBill.set(key, hit)
    }
  }
  for (const h of byBill.values()) {
    if (h.ids.length > 1) out.push({ claimIds: h.ids, message: `Hospital bill ${h.bill} (${h.hospital}) is on ${h.ids.length === 2 ? 'two' : h.ids.length} claims: ${h.ids.join(', ')}` })
  }
  const stays = entries.filter((e) => e.admitted && e.discharged)
  for (const [a, b] of pairs(stays)) {
    if (a.officerKey !== b.officerKey || a.patientRelation !== b.patientRelation) continue
    if (a.admitted <= b.discharged && b.admitted <= a.discharged) {
      out.push({ claimIds: [a.claimId, b.claimId], message: `${a.officerName}: two claims for overlapping stays (${a.claimId}, ${b.claimId})` })
    }
  }
  return out
}

export function medIssuesFor(saved: MedEntry[], entry: MedEntry): string[] {
  return medRegisterIssues([...saved, entry]).filter((i) => i.claimIds.includes(entry.claimId)).map((i) => i.message)
}
