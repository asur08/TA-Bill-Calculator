/** Checks across passed LTC bills: one officer's LTCs in a block, and leave encashed with LTC over a career. */
import { ENCASHMENT, LTC_ALLOWANCE } from '../rules/ltc'
import type { LtcEntry } from './ltcEntry'

const isFresh = (e: LtcEntry) => {
  const j = e.claim.joinedOn
  return j !== '' && e.firstDate < `${Number(j.slice(0, 4)) + LTC_ALLOWANCE.freshRecruit.years}${j.slice(4)}`
}
const HALF = ['', 'first', 'second']

export function ltcRegisterIssues(entries: LtcEntry[]): { claimIds: string[]; message: string }[] {
  const out: { claimIds: string[]; message: string }[] = []
  const byOfficer = new Map<string, LtcEntry[]>()
  for (const e of entries) byOfficer.set(e.officerKey, [...(byOfficer.get(e.officerKey) ?? []), e])
  for (const list of byOfficer.values()) {
    const name = list[0].officerName
    const byBlock = new Map<string, LtcEntry[]>()
    for (const e of list) byBlock.set(e.block, [...(byBlock.get(e.block) ?? []), e])
    for (const [block, inBlock] of byBlock) {
      const ht = inBlock.filter((e) => e.ltcType !== 'allIndia')
      const fresh = inBlock.some(isFresh)
      if (!fresh) {
        for (const half of [1, 2] as const) {
          const same = ht.filter((e) => e.half === half)
          if (same.length > 1) out.push({ claimIds: same.map((e) => e.claimId), message: `${name}: two home town LTCs in block ${block}, ${HALF[half]} half (${same.map((e) => e.claimId).join(', ')})` })
        }
      } else if (ht.length > LTC_ALLOWANCE.freshRecruit.homeTown) {
        out.push({ claimIds: ht.map((e) => e.claimId), message: `${name}: more than ${LTC_ALLOWANCE.freshRecruit.homeTown} home town LTCs in block ${block} (${ht.map((e) => e.claimId).join(', ')})` })
      }
      const ai = inBlock.filter((e) => e.ltcType === 'allIndia')
      if (ai.length > 1) out.push({ claimIds: ai.map((e) => e.claimId), message: `${name}: two anywhere-in-India LTCs in block ${block} (${ai.map((e) => e.claimId).join(', ')})` })
    }
    const declared = Math.max(0, ...list.map((e) => e.claim.earlier.encashedDays))
    const days = declared + list.reduce((a, e) => a + e.encashedDays, 0)
    if (days > ENCASHMENT.careerMax) {
      const ids = list.filter((e) => e.encashedDays > 0).map((e) => e.claimId)
      out.push({ claimIds: ids, message: `${name}: leave encashed with LTC adds up to ${days} days (limit ${ENCASHMENT.careerMax})` })
    }
  }
  return out
}

/** The issues that involve a bill about to be passed. */
export function ltcIssuesFor(saved: LtcEntry[], entry: LtcEntry): string[] {
  return ltcRegisterIssues([...saved, entry]).filter((i) => i.claimIds.includes(entry.claimId)).map((i) => i.message)
}
