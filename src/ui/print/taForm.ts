/**
 * Turns a claim and its result into what the office's TA Bill for Tour form asks for, item by item
 * (Part A items 5 to 12, Part B). Pure: the printed form only lays these out.
 */
import {
  CLASS_NAMES, dateOf, daysBetween, formatDate, formatDateTime, formatRupees, getDailyRates, getEntitlement, localDuty, toMinutes, tourSpan,
  type Claim, type ClaimResult, type Journey, type Paise,
} from '../../rules'

export interface FormRow {
  departure: string
  /** A flight's reporting time, from which time away is counted. */
  reporting?: string
  from: string
  arrival: string
  to: string
  mode: string
  fare: { rs: string; ps: string } | null
  km: string
  /** Halt at the place reached, until the next journey leaves it. */
  halt: { days: number; hours: number } | null
  purpose: string
}

export interface PartB {
  /** (a) Railway, air, bus, steamer fares. */
  fares: Paise
  /** (b) Road mileage: km paid, the rate when there is a single one, and the amount. */
  mileageKm: number
  mileageRate: Paise | null
  mileage: Paise
  /** (c) Daily allowance (food), as so many days at each daily amount. */
  da: { days: number; rate: Paise; amount: Paise }[]
  /** (d) Actual expenses: hotel and local taxi. */
  actual: Paise
  grossExact: Paise
  gross: Paise
  advance: Paise
  net: Paise
  netInWords: string
  pending: number
}

export interface TaForm {
  rows: FormRow[]
  air: { agents: string } | null
  rail: boolean
  roadModes: string | null
  freeBoardDates: string | null
  hotels: { from: string; to: string; name: string; dailyRate: Paise; total: Paise }[]
  hotelTotal: Paise
  higherClass: { date: string; from: string; to: string; mode: string; entitled: string; travelled: string; fare: Paise }[]
  railConnectedRoad: { date: string; from: string; to: string; fare: Paise }[]
  advance: Paise
  partB: PartB
}

const MODE_NAMES: Record<Journey['mode'], string> = { air: 'Air', train: 'Train', road: 'Road' }
const MILEAGE_KINDS = ['ownCar', 'taxi', 'auto', 'ownTwoWheeler']
const nameOf = (c: string) => CLASS_NAMES[c] ?? c
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const unique = (xs: string[]) => [...new Set(xs.map((x) => x.trim()).filter((x) => x !== ''))]

/** 511875 → { rs: '5,118', ps: '75' } for the form's Rs and Ps columns. */
export function splitRupees(p: Paise): { rs: string; ps: string } {
  const [rs, ps] = formatRupees(p).replace(/^-?Rs /, '').split('.')
  return { rs, ps }
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function below100(n: number): string {
  return n < 20 ? ONES[n] : [TENS[Math.floor(n / 10)], ONES[n % 10]].filter(Boolean).join(' ')
}

/** Whole number in words with Indian grouping: crore, lakh, thousand, hundred. */
function words(n: number): string {
  if (n === 0) return 'Zero'
  const parts: string[] = []
  const crore = Math.floor(n / 10000000)
  if (crore > 0) parts.push(`${words(crore)} Crore`)
  const lakh = Math.floor((n % 10000000) / 100000)
  if (lakh > 0) parts.push(`${below100(lakh)} Lakh`)
  const thousand = Math.floor((n % 100000) / 1000)
  if (thousand > 0) parts.push(`${below100(thousand)} Thousand`)
  const hundred = Math.floor((n % 1000) / 100)
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`)
  if (n % 100 > 0) parts.push(below100(n % 100))
  return parts.join(' ')
}

/** 511900 → 'Rupees Five Thousand One Hundred Nineteen only'. Uses the size of a negative amount. */
export function rupeesInWords(p: Paise): string {
  const abs = Math.abs(p)
  const rupees = Math.floor(abs / 100)
  const paise = abs % 100
  return `Rupees ${words(rupees)}${paise > 0 ? ` and Paise ${words(paise)}` : ''} only`
}

function entitledText(j: Journey, level: number): string {
  const e = getEntitlement(level, dateOf(j.departure))
  if (j.mode === 'air') return e.airMax === null ? `Not entitled to air travel (train: ${nameOf(e.trainMax)})` : nameOf(e.airMax)
  return nameOf(j.trainType === 'premium' ? e.premiumTrainMax : e.trainMax)
}

function mileageRateOf(j: Journey, level: number): Paise {
  const rates = getDailyRates(level, dateOf(j.departure)).mileagePerKm
  return j.notifiedRatePerKm ?? (j.travelClass === 'ownCar' || j.travelClass === 'taxi' ? rates.car : rates.twoWheeler)
}

export function taForm(claim: Claim, result: ClaimResult): TaForm {
  const level = claim.officer.payLevel
  const hq = claim.officer.headquarters
  const legs = [...claim.journeys].sort((a, b) => toMinutes(a.departure) - toMinutes(b.departure))
  const lineOf = new Map(result.lines.map((l) => [l.id, l]))
  const fareLine = (j: Journey) => lineOf.get(`fare:${j.id}`)

  const rows: FormRow[] = legs.map((j, i) => {
    const next = legs[i + 1]
    const home = hq.trim() !== '' && same(j.to, hq)
    const gap = next && !home ? toMinutes(next.departure) - toMinutes(j.arrival) : 0
    return {
      departure: formatDateTime(j.departure),
      ...(j.mode === 'air' && j.reportingTime ? { reporting: formatDateTime(j.reportingTime) } : {}),
      from: j.from,
      arrival: formatDateTime(j.arrival),
      to: j.to,
      mode: `${MODE_NAMES[j.mode]}, ${nameOf(j.travelClass)}`,
      fare: j.farePaid > 0 ? splitRupees(j.farePaid) : null,
      km: j.mode === 'road' && j.km !== undefined ? String(j.km) : '',
      halt: gap > 0 ? { days: Math.floor(gap / 1440), hours: Math.floor((gap % 1440) / 60) } : null,
      purpose: home ? 'Return to headquarters' : (claim.other.purpose ?? ''),
    }
  })

  const airLegs = legs.filter((j) => j.mode === 'air')
  const roadLegs = legs.filter((j) => j.mode === 'road')
  const span = tourSpan(claim)

  const hotels = claim.hotelStays.map((s) => {
    const nights = Math.max(1, daysBetween(s.checkIn, s.checkOut))
    return {
      from: formatDate(s.checkIn), to: formatDate(s.checkOut), name: `${s.hotelName}, ${s.city}`,
      dailyRate: Math.round(s.amountPaid / nights), total: s.amountPaid + (s.gstPaid ?? 0),
    }
  })

  const higherClass = legs
    .filter((j) => ['FARE_HIGHER_CLASS', 'FARE_L5_AIR'].includes(fareLine(j)?.ruleId ?? ''))
    .map((j) => ({
      date: formatDate(dateOf(j.departure)), from: j.from, to: j.to, mode: MODE_NAMES[j.mode],
      entitled: entitledText(j, level), travelled: nameOf(j.travelClass), fare: j.farePaid,
    }))

  const railConnectedRoad = roadLegs
    .filter((j) => j.railConnected)
    .map((j) => ({ date: formatDate(dateOf(j.departure)), from: j.from, to: j.to, fare: j.farePaid }))

  // Part B: own vehicle, taxi and auto paid by the km go under road mileage; every other fare under (a).
  const local = localDuty(claim)
  const mileageLegs = legs.filter((j) => j.mode === 'road' && MILEAGE_KINDS.includes(j.travelClass) && fareLine(j)?.ruleId === 'ROAD_MILEAGE')
  const mileage = mileageLegs.reduce((sum, j) => sum + (fareLine(j)?.allowed ?? 0), 0)
  const fares = result.subtotals.fare - mileage
  const mileageKm = mileageLegs.reduce((sum, j) => sum + (local ? Math.min(j.km ?? 0, local.km) : (j.km ?? 0)), 0)
  const rates = unique(mileageLegs.map((j) => String(mileageRateOf(j, level))))

  const byRate = new Map<Paise, number>()
  for (const l of result.lines) {
    if (l.category === 'food' && l.allowed > 0) byRate.set(l.allowed, (byRate.get(l.allowed) ?? 0) + 1)
  }
  const da = [...byRate].sort((a, b) => b[0] - a[0]).map(([rate, days]) => ({ days, rate, amount: rate * days }))

  const net = result.netPayable
  return {
    rows,
    air: airLegs.length > 0 ? { agents: unique(airLegs.map((j) => j.bookingAgent ?? '')).join(', ') } : null,
    rail: legs.some((j) => j.mode === 'train'),
    roadModes: roadLegs.length > 0 ? unique(roadLegs.map((j) => nameOf(j.travelClass))).join(', ') : null,
    freeBoardDates: claim.other.freeMealsAndStay && span ? `${formatDate(span.firstDate)} to ${formatDate(span.lastDate)}` : null,
    hotels,
    hotelTotal: hotels.reduce((sum, h) => sum + h.total, 0),
    higherClass,
    railConnectedRoad,
    advance: claim.other.advance,
    partB: {
      fares,
      mileageKm,
      mileageRate: rates.length === 1 ? Number(rates[0]) : null,
      mileage,
      da,
      actual: result.subtotals.hotel + result.subtotals.taxi,
      grossExact: result.totalAllowedExact,
      gross: result.totalAllowed,
      advance: result.advance,
      net,
      netInWords: net < 0 ? `Recoverable from the officer: ${rupeesInWords(net)}` : rupeesInWords(net),
      pending: result.flags.filter((f) => f.decided === undefined).length,
    },
  }
}
