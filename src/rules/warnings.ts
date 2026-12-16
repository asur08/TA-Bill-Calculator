/** Warnings and decisions for the checker (office brief, plus app checks). */
import { addDays, dateOf, daysBetween, formatDate, toMinutes } from './datetime'
import { formatRupees } from './money'
import { getDailyRates } from './rates'
import { tourSpan } from './tour'
import type { Claim, HotelStay, Warning } from './types'

const LATE_AFTER_DAYS = 60
const ADVANCE_DUE_DAYS = 15
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

function nightsOf(s: HotelStay): string[] {
  const n = Math.max(0, daysBetween(s.checkIn, s.checkOut))
  return Array.from({ length: n }, (_, i) => addDays(s.checkIn, i))
}

export function claimWarnings(claim: Claim): Warning[] {
  const out: Warning[] = []
  const span = tourSpan(claim)

  // Claim made more than 60 days after the journey ended.
  if (span) {
    const days = daysBetween(dateOf(span.end), claim.submittedOn)
    if (days > LATE_AFTER_DAYS) {
      out.push({ code: 'LATE_CLAIM', severity: 'warning', message: `Claim submitted ${days} days after the journey ended (more than ${LATE_AFTER_DAYS} days)` })
    }
  }

  // A claim cannot be made before the tour has ended.
  if (span && claim.submittedOn < dateOf(span.end)) {
    out.push({ code: 'CLAIM_DATE', severity: 'warning', message: `The claim is dated ${formatDate(claim.submittedOn)}, before the tour ended on ${formatDate(dateOf(span.end))}. Check the date of submitting the claim` })
  }

  // Advance: the adjustment bill is due within 15 days of return.
  if (claim.other.advance > 0) {
    if (span) {
      const due = addDays(dateOf(span.end), ADVANCE_DUE_DAYS)
      const late = claim.submittedOn > due
      out.push({
        code: 'ADVANCE_15D', severity: late ? 'warning' : 'info',
        message: `Advance of ${formatRupees(claim.other.advance)} taken: the adjustment bill ${late ? 'was due' : 'is due'} by ${formatDate(due)} (${ADVANCE_DUE_DAYS} days after return)`,
      })
    } else {
      out.push({ code: 'ADVANCE_15D', severity: 'info', message: `Advance of ${formatRupees(claim.other.advance)} taken: the adjustment bill is due within ${ADVANCE_DUE_DAYS} days of return` })
    }
  }

  // Boarding passes missing for air journeys.
  for (const j of claim.journeys) {
    if (j.mode === 'air' && !j.boardingPassAttached) {
      out.push({ code: 'BOARDING_PASS', severity: 'warning', message: `${j.from} to ${j.to} (${formatDate(dateOf(j.departure))}): boarding pass is not attached` })
    }
  }

  // Flights: time away is counted from the reporting time on the ticket (SR 71 note 1).
  for (const j of claim.journeys) {
    if (j.mode === 'air' && !j.reportingTime) {
      out.push({ code: 'AIR_REPORTING', severity: 'info', message: `${j.from} to ${j.to} (${formatDate(dateOf(j.departure))}): reporting time not entered, so time away is counted from take-off. Enter the reporting time printed on the ticket` })
    }
  }

  // Overlapping dates within the claim.
  const js = claim.journeys
  for (let a = 0; a < js.length; a++) {
    for (let b = a + 1; b < js.length; b++) {
      if (toMinutes(js[a].departure) < toMinutes(js[b].arrival) && toMinutes(js[b].departure) < toMinutes(js[a].arrival)) {
        out.push({ code: 'OVERLAP', severity: 'warning', message: `Journeys ${js[a].from} to ${js[a].to} and ${js[b].from} to ${js[b].to} overlap in time` })
      }
    }
  }
  const stays = claim.hotelStays
  for (let a = 0; a < stays.length; a++) {
    for (let b = a + 1; b < stays.length; b++) {
      const nb = new Set(nightsOf(stays[b]))
      const shared = nightsOf(stays[a]).filter((n) => nb.has(n))
      if (shared.length > 0) {
        out.push({ code: 'OVERLAP', severity: 'warning', message: `Hotel stays at ${stays[a].hotelName} and ${stays[b].hotelName} share the night of ${formatDate(shared[0])}` })
      }
    }
  }
  const taxiDates = new Map<string, number>()
  for (const t of claim.localTaxi) taxiDates.set(t.date, (taxiDates.get(t.date) ?? 0) + 1)
  for (const [date, n] of taxiDates) {
    if (n > 1) out.push({ code: 'OVERLAP', severity: 'warning', message: `${n} local taxi entries on ${formatDate(date)}` })
  }

  if (claim.other.leaveCombined) {
    out.push({ code: 'LEAVE_COMBINED', severity: 'decision', message: 'Leave combined with tour — needs a manual decision' })
  }
  if (claim.other.onTraining) {
    out.push({ code: 'TRAINING', severity: 'decision', message: 'Training rules are not in this version — check manually' })
  }

  // Dates that are allowed but unusual: usually a wrong day or year.
  for (const j of js) {
    const days = (toMinutes(j.arrival) - toMinutes(j.departure)) / 1440
    if (days > 3) out.push({ code: 'IMPLAUSIBLE_DATES', severity: 'warning', message: `The journey ${j.from} to ${j.to} lasts ${Math.floor(days)} days. Check the dates` })
  }
  if (span && daysBetween(dateOf(span.start), dateOf(span.end)) > 60) {
    out.push({ code: 'IMPLAUSIBLE_DATES', severity: 'warning', message: `The tour runs from ${formatDate(dateOf(span.start))} to ${formatDate(dateOf(span.end))}, more than 60 days. Check the dates` })
  }

  // The tour should start and end at headquarters.
  const hq = claim.officer.headquarters
  if (js.length > 0 && hq.trim() !== '') {
    const first = js.reduce((a, b) => (toMinutes(a.departure) <= toMinutes(b.departure) ? a : b))
    const last = js.reduce((a, b) => (toMinutes(a.arrival) >= toMinutes(b.arrival) ? a : b))
    if (!same(first.from, hq)) out.push({ code: 'ROUTE_HQ', severity: 'warning', message: `The tour starts from ${first.from}, not headquarters (${hq})` })
    if (!same(last.to, hq)) out.push({ code: 'ROUTE_HQ', severity: 'warning', message: `The tour ends at ${last.to}, not headquarters (${hq})` })
  }

  // Items outside the tour dates.
  if (span) {
    for (const s of stays) {
      if (s.checkIn < span.firstDate || s.checkOut > span.lastDate) {
        out.push({ code: 'OUTSIDE_TOUR', severity: 'warning', message: `Hotel stay ${formatDate(s.checkIn)} to ${formatDate(s.checkOut)} at ${s.hotelName} is outside the tour dates (${formatDate(span.firstDate)} to ${formatDate(span.lastDate)})` })
      }
    }
    for (const t of claim.localTaxi) {
      if (t.date < span.firstDate || t.date > span.lastDate) {
        out.push({ code: 'OUTSIDE_TOUR', severity: 'warning', message: `Local taxi on ${formatDate(t.date)} is outside the tour dates (${formatDate(span.firstDate)} to ${formatDate(span.lastDate)})` })
      }
    }
  }

  // Level 12-13 taxi is limited to 50 km a day: the km is needed.
  for (const t of claim.localTaxi) {
    const rule = getDailyRates(claim.officer.payLevel, t.date).taxi
    if (rule.kind === 'kmCap' && (t.km === undefined || t.km <= 0)) {
      out.push({ code: 'TAXI_50KM', severity: 'warning', message: `Local taxi on ${formatDate(t.date)}: enter the km run; it is taken as within ${rule.km} km until then` })
    }
  }

  return out
}
