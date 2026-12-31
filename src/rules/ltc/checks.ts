/** Who may travel on LTC, whether the block still has an LTC left, and the leave and time limits. */
import { addDays, daysBetween, type LocalDate } from '../datetime'
import type { KindFlag, KindLine, KindWarning } from '../kinds/common'
import { blockLabel, blockOf, previousBlock } from './block'
import { shareOf } from './fares'
import { FAMILY, LTC_ALLOWANCE, SPECIAL_DISPENSATION, TIME_LIMITS } from './ltcRates'
import { LTC_RULES } from './ltcRules'
import { DEPENDENT_RELATIONS, LTC_TYPE_NAMES, RELATION_NAMES, type LtcClaim } from './types'

const departures = (c: LtcClaim): LocalDate[] =>
  c.journeys.filter((j) => j.departure !== '').map((j) => j.departure.slice(0, 10)).sort()
const firstDay = (c: LtcClaim) => departures(c)[0]
const lastDay = (c: LtcClaim) => departures(c).at(-1)
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')

export function ineligibleMembers(c: LtcClaim): { id: string; why: string }[] {
  const out: { id: string; why: string }[] = []
  let children = 0
  for (const m of c.members) {
    if (m.relation === 'son' || m.relation === 'daughter') {
      children += 1
      if (children > FAMILY.childrenMax) out.push({ id: m.id, why: 'more than two children (check the exemption for children born before 20.10.1998)' })
      continue
    }
    if (DEPENDENT_RELATIONS.includes(m.relation) && !m.dependent) out.push({ id: m.id, why: 'not declared dependent' })
    else if (m.relation === 'brother' && m.age >= FAMILY.minorBrotherAge) out.push({ id: m.id, why: 'not a minor' })
  }
  return out
}

export function memberFlags(c: LtcClaim, fareLines: KindLine[]): KindFlag[] {
  const total = fareLines.reduce((a, l) => a + l.allowed, 0)
  return ineligibleMembers(c).map(({ id, why }) => {
    const m = c.members.find((x) => x.id === id)!
    const restricted: Record<string, number> = {}
    for (const j of c.journeys.filter((j) => j.memberIds.includes(id))) {
      const line = fareLines.find((l) => l.id === `fare:${j.id}`)
      if (line) restricted[line.id] = line.allowed - shareOf(j, line.allowed, [id])
    }
    const lineIds = Object.keys(restricted)
    const cut = lineIds.reduce((a, k) => a + (fareLines.find((l) => l.id === k)!.allowed - restricted[k]), 0)
    return {
      id: `member:${id}`, lineIds, rule: LTC_RULES.family, provisional: 'allow', restricted,
      question: `${m.name} (${RELATION_NAMES[m.relation]}): ${why}. Pay their fare?`,
      options: [
        { choice: 'allow', label: 'Pay their fare', amount: total },
        { choice: 'restrict', label: 'Do not pay their fare', amount: total - cut },
      ],
    }
  })
}

export function blockCheck(c: LtcClaim): { warnings: KindWarning[]; flags: KindFlag[] } {
  const first = firstDay(c)
  if (!first) return { warnings: [], flags: [] }
  const warnings: KindWarning[] = []
  const now = blockOf(first)
  const block = c.carriedOver ? previousBlock(now) : now
  if (c.carriedOver && Number(first.slice(0, 4)) !== now.start) {
    warnings.push({ code: 'LTC_CARRY', severity: 'warning', message: `A carried-over LTC must be taken in the first year of the next block (${now.start}). This one starts in ${first.slice(0, 4)}.` })
  }
  const e = c.earlier
  // Same date, N years after joining (compared as text, so 29 February needs no special case).
  const freshUntil = c.joinedOn === '' ? '' : `${Number(c.joinedOn.slice(0, 4)) + LTC_ALLOWANCE.freshRecruit.years}${c.joinedOn.slice(4)}`
  const fresh = freshUntil !== '' && first < freshUntil
  const homeTownKind = c.ltcType !== 'allIndia'
  const none = fresh
    ? homeTownKind ? e.homeTown >= LTC_ALLOWANCE.freshRecruit.homeTown : e.allIndia >= LTC_ALLOWANCE.freshRecruit.allIndia
    : homeTownKind
      ? e.homeTownThisHalf || e.homeTown + e.allIndia >= LTC_ALLOWANCE.normal.total
      : e.allIndia >= LTC_ALLOWANCE.normal.allIndia || e.homeTown >= LTC_ALLOWANCE.normal.homeTown
  const label = blockLabel(block) + (c.carriedOver ? ' (carried over)' : '')
  const half = c.carriedOver ? '' : `, ${now.half === 1 ? 'first' : 'second'} half`
  warnings.push({
    code: 'LTC_BLOCK_INFO', severity: 'info',
    message: `Block ${label}${half}. Declared already used: home town ${e.homeTown}, anywhere in India ${e.allIndia}. Check against the service book.`,
  })
  const flags: KindFlag[] = none
    ? [{
        id: 'block', lineIds: '*', rule: LTC_RULES.block, provisional: 'allow', restricted: {},
        question: `The declared LTCs already used in block ${blockLabel(block)} leave no ${homeTownKind ? 'home town' : 'anywhere in India'} LTC. Pay this claim?`,
        options: [{ choice: 'allow', label: 'Pay this claim', amount: 0 }, { choice: 'restrict', label: 'Do not pay', amount: 0 }],
      }]
    : []
  return { warnings, flags }
}

export function leaveAndTimeWarnings(c: LtcClaim): KindWarning[] {
  const w: KindWarning[] = []
  const first = firstDay(c)
  const last = lastDay(c)
  if (c.leave.from && c.leave.to) {
    const lo = addDays(c.leave.from, -TIME_LIMITS.holidayDays)
    const hi = addDays(c.leave.to, TIME_LIMITS.holidayDays)
    if (departures(c).some((d) => d < lo || d > hi)) {
      w.push({ code: 'LTC_OUTSIDE_LEAVE', severity: 'info', message: 'A journey is outside the leave dates. It may be a holiday before or after the leave: check.' })
    }
  }
  if (last && c.submittedOn) {
    const limit = c.advance > 0 ? TIME_LIMITS.claimDaysWithAdvance : TIME_LIMITS.claimDaysWithoutAdvance
    if (daysBetween(last, c.submittedOn) > limit) {
      w.push({ code: 'LTC_LATE', severity: 'warning', message: `The claim is submitted more than ${limit} days after the return journey (${c.advance > 0 ? 'an advance was drawn' : 'no advance'}). A late claim may be forfeited: check.` })
    }
  }
  if (first && c.advance > 0 && c.advanceDrawnOn && daysBetween(c.advanceDrawnOn, first) > TIME_LIMITS.advanceStartDays) {
    w.push({ code: 'LTC_ADVANCE_START', severity: 'warning', message: `The journey started more than ${TIME_LIMITS.advanceStartDays} days after the advance was drawn. The advance may have to be refunded: check.` })
  }
  if (c.ltcType === 'specialRegion' && first && first > SPECIAL_DISPENSATION.until) {
    w.push({ code: 'LTC_SPECIAL_ENDED', severity: 'warning', message: `The special dispensation (${LTC_TYPE_NAMES.specialRegion}) is known to run only until 25.09.2028. Check whether it was extended.` })
  }
  if (c.ltcType === 'homeTown' && c.journeys.length > 0 && !c.journeys.some((j) => norm(j.to) === norm(c.homeTown))) {
    w.push({ code: 'LTC_ROUTE', severity: 'warning', message: `No journey ends at the declared home town (${c.homeTown.trim()}). Check the route.` })
  }
  if (c.spouseGovtServant) {
    w.push({ code: 'LTC_SPOUSE', severity: 'info', message: 'Your spouse is also a Government servant: the same family member can be claimed by only one of you in a block.' })
  }
  return w
}
