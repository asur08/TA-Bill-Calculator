/** Checks across passed medical bills: the same CGHS code on the same date claimed twice by one officer. */
import { formatDate } from '../rules/datetime'
import type { MedEntry } from './medEntry'

export function medRegisterIssues(entries: MedEntry[]): { claimIds: string[]; message: string }[] {
  const seen = new Map<string, { name: string; code: string; date: string; ids: string[] }>()
  for (const e of entries) {
    for (const l of e.lines) {
      if (!l.code || !l.date) continue
      const key = `${e.officerKey}|${l.code}|${l.date}`
      const hit = seen.get(key) ?? { name: e.officerName, code: l.code, date: l.date, ids: [] }
      if (!hit.ids.includes(e.claimId)) hit.ids.push(e.claimId)
      seen.set(key, hit)
    }
  }
  return [...seen.values()].filter((h) => h.ids.length > 1).map((h) => ({ claimIds: h.ids, message: `${h.name}: ${h.code} on ${formatDate(h.date)} is claimed in ${h.ids.join(' and ')}` }))
}

export function medIssuesFor(saved: MedEntry[], entry: MedEntry): string[] {
  return medRegisterIssues([...saved.filter((e) => e.claimId !== entry.claimId), entry]).filter((i) => i.claimIds.includes(entry.claimId)).map((i) => i.message)
}
