/** Fares by entitlement (OM para 2 A(i), A(ii)), with sanction flags from the office brief. */
import { dateOf, isLocalDateTime } from './datetime'
import { formatRupees } from './money'
import { roadFare } from './mileage'
import { fareOf, groupTicketText } from './share'
import {
  AIR_CLASS_ORDER, AUTHORISED_AIR_AGENTS, EARLIEST_RATE_DATE, getEntitlement, TRAIN_CLASS_ORDER,
} from './rates'
import type { Claim, Decision, Flag, Journey, LineResult, Paise, RuleId, Warning } from './types'

export const CLASS_NAMES: Record<string, string> = {
  '1AC': 'AC First Class (1AC)', '2AC': 'AC 2-tier (2AC)', FC: 'First Class', '3AC': 'AC 3-tier (3AC)',
  CC: 'AC Chair Car', SL: 'Sleeper', '2S': 'Second Sitting', EC: 'Executive Chair Car',
  business: 'Business class', club: 'Club class', economy: 'Economy class',
  acBus: 'AC bus', bus: 'Bus', ownCar: 'Own car', taxi: 'Taxi', auto: 'Auto', ownTwoWheeler: 'Own two-wheeler',
  deptVehicle: 'Department vehicle',
}
const nameOf = (c: string) => CLASS_NAMES[c] ?? c

function isAuthorisedAgent(agent: string | undefined): boolean {
  const a = (agent ?? '').trim().toLowerCase()
  return a !== '' && AUTHORISED_AIR_AGENTS.names.some((n) => a.includes(n.toLowerCase()))
}

/** Is the class travelled above the entitled one? A class missing from the order counts as above. */
function isAbove(j: Journey, entitled: string): boolean {
  if (j.mode === 'air') {
    const travelled = j.travelClass === 'club' ? 'business' : j.travelClass
    const rank = AIR_CLASS_ORDER.indexOf(travelled as 'business' | 'economy')
    return rank < AIR_CLASS_ORDER.indexOf(entitled as 'business' | 'economy')
  }
  const order = TRAIN_CLASS_ORDER[j.trainType === 'premium' ? 'premium' : 'regular']
  return order.indexOf(j.travelClass as never) < order.indexOf(entitled as never)
}

export function fareLines(claim: Claim): { lines: LineResult[]; flags: Flag[]; warnings: Warning[] } {
  const lines: LineResult[] = []
  const flags: Flag[] = []
  const warnings: Warning[] = []
  const level = claim.officer.payLevel
  const decisionFor = (f: Flag): Decision => claim.decisions[f.id] ?? f.provisional
  const settle = (f: Flag): Flag => ({ ...f, decided: claim.decisions[f.id] })

  for (const entered of claim.journeys) {
    // On one ticket for the team the officer's fare is the share; every check below then works on the share.
    const j: Journey = entered.groupTicket ? { ...entered, farePaid: fareOf(entered) } : entered
    const shared = groupTicketText(entered)
    const share = (reason: string) => (shared ? `${shared[0].toUpperCase()}${shared.slice(1)}. ${reason}` : reason)
    const date = dateOf(j.departure)
    const id = `fare:${j.id}`
    const label = `Fare ${j.from} to ${j.to} (${nameOf(j.travelClass)})`
    const where = `${j.from} to ${j.to}`

    if (j.mode === 'road') {
      const r = roadFare(j, level)
      warnings.push(...r.warnings)
      lines.push({ id, category: 'fare', date, label, claimed: j.farePaid > 0 ? j.farePaid : r.allowed, allowed: r.allowed, reason: share(r.reason), ruleId: r.ruleId })
      continue
    }

    const ent = getEntitlement(level, date)
    let amount: Paise
    let ruleId: RuleId = 'FARE_ENTITLED'
    let reason: string
    const myFlags: Flag[] = []

    if (j.mode === 'air' && ent.airMax === null) {
      // Level 5 and below: no air entitlement.
      ruleId = 'FARE_L5_AIR'
      if (j.airPermission === 'yes' && j.travelClass !== 'economy') {
        // Permission to fly covers economy; a higher class is paid at the economy fare the officer enters.
        ruleId = 'FARE_HIGHER_CLASS'
        const economy = j.entitledClassFare ?? 0
        if (economy <= 0) {
          amount = 0
          warnings.push({ code: 'FARE_HIGHER_CLASS', severity: 'warning', message: `${where}: the flight was allowed in advance, but in ${nameOf(j.travelClass)}; enter the economy fare and attach the screenshot from the booking website` })
          reason = `Flight was allowed in advance, but ${nameOf(j.travelClass)} is above economy; the economy fare is not entered, so nothing is allowed yet`
        } else {
          amount = Math.min(j.farePaid, economy)
          reason = `Flight was allowed in advance, but ${nameOf(j.travelClass)} is above economy; fare paid ${formatRupees(j.farePaid)}, economy fare ${formatRupees(economy)} → ${formatRupees(amount)}`
        }
      } else if (j.airPermission === 'yes') {
        amount = j.farePaid
        reason = `Flight was allowed in advance by the competent authority, so the actual fare ${formatRupees(j.farePaid)} is allowed`
      } else {
        const train = j.entitledClassFare ?? 0
        if (train <= 0) {
          warnings.push({ code: 'FARE_L5_AIR', severity: 'warning', message: `${where}: enter the entitled train fare (First Class, AC-III or Chair Car) so the restricted figure can be shown` })
        }
        const flag: Flag = {
          id: `${j.id}:L5_AIR`, lineId: id, ruleId: 'FARE_L5_AIR',
          question: 'This flight was not allowed in advance for a Level 5 or below officer. Allow the air fare, or restrict it to the entitled train fare?',
          options: [
            { choice: 'allow', label: `Allow the air fare ${formatRupees(j.farePaid)}`, amount: j.farePaid },
            { choice: 'restrict', label: `Restrict to the entitled train fare ${formatRupees(train)}`, amount: train },
          ],
          provisional: 'restrict',
        }
        myFlags.push(settle(flag))
        const d = decisionFor(flag)
        amount = d === 'allow' ? j.farePaid : train
        reason = `Air fare ${formatRupees(j.farePaid)}; entitled train fare ${formatRupees(train)}. Flight not allowed in advance — for the sanctioning authority to decide. ` +
          (claim.decisions[flag.id] ? `Decided: ${d === 'allow' ? 'air fare allowed' : 'restricted to the entitled train fare'}.` : 'The lower figure counts until it is decided.')
      }
    } else {
      const entitled = j.mode === 'air' ? ent.airMax! : j.trainType === 'premium' ? ent.premiumTrainMax : ent.trainMax
      if (isAbove(j, entitled)) {
        ruleId = 'FARE_HIGHER_CLASS'
        const entFare = j.entitledClassFare ?? 0
        if (entFare <= 0) {
          amount = 0
          warnings.push({ code: 'FARE_HIGHER_CLASS', severity: 'warning', message: `${where}: travelled above the entitled class; enter the fare of the entitled class and attach the screenshot from the booking website` })
          reason = `${nameOf(j.travelClass)} is above the entitled ${nameOf(entitled)}; the entitled-class fare is not entered, so nothing is allowed yet`
        } else {
          amount = Math.min(j.farePaid, entFare)
          reason = `${nameOf(j.travelClass)} is above the entitled ${nameOf(entitled)}; fare paid ${formatRupees(j.farePaid)}, entitled-class fare ${formatRupees(entFare)} → ${formatRupees(amount)}`
        }
      } else {
        amount = j.farePaid
        reason = `${nameOf(j.travelClass)} is within the entitled ${nameOf(entitled)}; actual fare ${formatRupees(j.farePaid)} allowed`
      }
    }

    if (j.mode === 'air' && !isAuthorisedAgent(j.bookingAgent)) {
      const names = AUTHORISED_AIR_AGENTS.names.join(', ')
      const flag: Flag = {
        id: `${j.id}:AIR_AGENT`, lineId: id, ruleId: 'AIR_AGENT',
        question: `The air ticket was booked through ${j.bookingAgent?.trim() ? `"${j.bookingAgent.trim()}"` : 'an agent that is not entered'}, not ${names}. Allow the fare, or disallow it?`,
        options: [
          { choice: 'allow', label: `Allow ${formatRupees(amount)}`, amount },
          { choice: 'restrict', label: `Disallow (${formatRupees(0)})`, amount: 0 },
        ],
        provisional: 'restrict',
      }
      myFlags.push(settle(flag))
      const d = decisionFor(flag)
      reason += ` Booked through ${j.bookingAgent?.trim() ? `"${j.bookingAgent.trim()}"` : 'an agent not entered'}, which is not an authorised agent — for decision. ` +
        (claim.decisions[flag.id] ? `Decided: ${d === 'allow' ? 'allowed' : 'disallowed'}.` : `Counted as ${formatRupees(0)} until it is decided.`)
      if (d === 'restrict') amount = 0
    }

    flags.push(...myFlags)
    const plain = ruleId === 'FARE_ENTITLED'
    lines.push({
      id, category: 'fare', date, label, claimed: j.farePaid, allowed: amount, reason: share(reason),
      ruleId: myFlags.length && plain ? myFlags[0].ruleId : plain && shared ? 'GROUP_TICKET' : ruleId, flagId: myFlags[0]?.id,
    })
  }

  return { lines, flags, warnings }
}

/** Which extra questions the form should ask for a journey (kept here so the screens never decide rules). */
export function journeyInputs(j: Journey, level: number): {
  askAirPermission: boolean
  askEntitledFare: boolean
  entitledFareFor: 'higher' | 'l5air' | 'rail' | null
} {
  // Never throws: a half-typed or odd date, or a level outside 1-18, simply asks nothing extra.
  if (!Number.isInteger(level) || level < 1 || level > 18) return { askAirPermission: false, askEntitledFare: false, entitledFareFor: null }
  const typed = isLocalDateTime(j.departure) ? dateOf(j.departure) : EARLIEST_RATE_DATE
  const date = typed < EARLIEST_RATE_DATE ? EARLIEST_RATE_DATE : typed
  if (j.mode === 'road') {
    const rail = !!j.railConnected && (j.travelClass === 'bus' || j.travelClass === 'acBus')
    return { askAirPermission: false, askEntitledFare: rail, entitledFareFor: rail ? 'rail' : null }
  }
  const ent = getEntitlement(level, date)
  if (j.mode === 'air' && ent.airMax === null) {
    if (j.airPermission === 'yes') {
      const higher = j.travelClass !== 'economy'
      return { askAirPermission: true, askEntitledFare: higher, entitledFareFor: higher ? 'higher' : null }
    }
    return { askAirPermission: true, askEntitledFare: true, entitledFareFor: 'l5air' }
  }
  const entitled = j.mode === 'air' ? ent.airMax! : j.trainType === 'premium' ? ent.premiumTrainMax : ent.trainMax
  const higher = isAbove(j, entitled)
  return { askAirPermission: false, askEntitledFare: higher, entitledFareFor: higher ? 'higher' : null }
}
