/**
 * What to type into the PFMS e-Claim form (e-Claim, then RPR-14 TA Bill, then Tour), part by part, in PFMS's own words.
 * Pure: the screen only lays this out. Every amount is what the calculator allows, never what was merely claimed.
 * The field names follow a 2026 guide and a Ministry circular (the PFMS screens need a login), so they may differ a little.
 */
import {
  CLASS_NAMES, daysBetween, formatRupees, type Claim, type ClaimResult, type Journey, type Paise,
} from '../../rules'

/** One thing to type or pick in PFMS. An empty `value` means this app does not have it. */
export interface Item { label: string; value: string; note?: string }

export interface Group { title: string; items: Item[]; warning?: string }

export interface DocumentSlot { slot: number; tag: string; what: string[] }

export interface PfmsSheet {
  /** Decisions still pending: the amounts may change, so the sheet should not be entered yet. */
  provisional: number
  claimant: Item[]
  claimantNote: string
  advance: Item[]
  journeys: (Group & { warning: string })[]
  absenceNote: string
  hotels: Group[]
  taxi: Item[]
  food: { claimed: 'Yes' | 'No'; days: Item[]; total: string }
  totals: Item[]
  documents: DocumentSlot[]
}

const slash = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
const time = (dt: string) => dt.slice(11, 16)
/** Amounts as plain numbers (no Rs, no commas) so they can be pasted into a number box. */
export const plain = (p: Paise) => (p / 100).toFixed(2)

export interface PfmsMode { mode: 'Air' | 'Rail' | 'Bus' | 'Others'; specify: string; travelClass: string; warning: string }

const RAIL: Record<string, string> = { '1AC': 'AC-I', '2AC': 'AC-II', '3AC': 'AC-III', SL: 'Sleeper', '2S': '2S' }
const OTHERS: Record<string, { specify: string; travelClass: string }> = {
  ownCar: { specify: 'Own car', travelClass: 'AC or Non-AC, as used' },
  taxi: { specify: 'Taxi', travelClass: 'AC or Non-AC, as used' },
  auto: { specify: 'Auto', travelClass: 'Non-AC' },
  ownTwoWheeler: { specify: 'Own two-wheeler', travelClass: 'Non-AC' },
  deptVehicle: { specify: 'Department vehicle', travelClass: 'AC or Non-AC, as used' },
}

/** The mode and class as PFMS's drop-downs name them (Air, Rail, Bus, Others). A class PFMS does not list is flagged, not guessed. */
export function pfmsMode(j: Journey): PfmsMode {
  if (j.mode === 'air') return { mode: 'Air', specify: '', travelClass: j.travelClass === 'economy' ? 'Economy' : 'Business', warning: '' }
  if (j.mode === 'train') {
    const c = RAIL[j.travelClass]
    return c
      ? { mode: 'Rail', specify: '', travelClass: c, warning: '' }
      : {
          mode: 'Rail', specify: '', travelClass: '',
          warning: `${CLASS_NAMES[j.travelClass] ?? j.travelClass} is not in the PFMS list (2S, Sleeper, AC-III, AC-II, AC-I). Ask your accounts section which one to choose.`,
        }
  }
  if (j.travelClass === 'acBus') return { mode: 'Bus', specify: '', travelClass: 'AC', warning: '' }
  if (j.travelClass === 'bus') return { mode: 'Bus', specify: '', travelClass: 'Non-AC', warning: '' }
  const o = OTHERS[j.travelClass] ?? { specify: CLASS_NAMES[j.travelClass] ?? j.travelClass, travelClass: 'AC or Non-AC, as used' }
  return { mode: 'Others', ...o, warning: '' }
}

/** File name for a PDF slot: the claim reference number plus a short tag, 25 characters at most (shortening the tag if needed). */
export function pfmsFileName(crn: string, tag: string): { name: string; ok: boolean } {
  const clean = crn.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase()
  if (clean === '') return { name: `CRN_${tag}.pdf`, ok: false }
  for (let n = tag.length; n >= 1; n--) {
    const name = `${clean}_${tag.slice(0, n)}.pdf`
    if (name.length <= 25) return { name, ok: true }
  }
  return { name: `${clean}_${tag}.pdf`, ok: false }
}

export function pfmsSheet(claim: Claim, result: ClaimResult): PfmsSheet {
  const lineOf = (id: string) => result.lines.find((l) => l.id === id)
  const o = claim.officer

  const journeys = [...claim.journeys]
    .sort((a, b) => (a.departure < b.departure ? -1 : a.departure > b.departure ? 1 : 0))
    .map((j, i) => {
      const m = pfmsMode(j)
      const line = lineOf(`fare:${j.id}`)
      const allowed = line?.allowed ?? 0
      const items: Item[] = [
        { label: 'Departure date', value: slash(j.departure.slice(0, 10)) },
        { label: 'Departure time', value: time(j.departure) },
        { label: 'Arrival date', value: slash(j.arrival.slice(0, 10)) },
        { label: 'Arrival time', value: time(j.arrival) },
        { label: 'From place', value: j.from },
        { label: 'To place', value: j.to },
        j.km !== undefined && j.km > 0
          ? { label: 'Distance (km)', value: String(j.km) }
          : { label: 'Distance (km)', value: '', note: 'Not entered in this app. PFMS asks for it: add it on the officer form, or work it out (for example on a map).' },
        { label: 'Mode of travel', value: m.mode },
        ...(m.specify ? [{ label: 'Specify the mode', value: m.specify }] : []),
        { label: 'Travel class', value: m.travelClass, ...(m.warning ? { note: m.warning } : {}) },
        {
          label: 'Amount to claim', value: plain(allowed),
          ...(line && allowed !== j.farePaid ? { note: `${j.farePaid > 0 ? `${formatRupees(j.farePaid)} was paid. ` : ''}${line.reason}` } : {}),
        },
      ]
      return { title: `Journey ${i + 1}: ${j.from} to ${j.to}`, items, warning: m.warning }
    })

  const hotels: Group[] = claim.hotelStays.map((s, i) => {
    const nights = Math.max(1, daysBetween(s.checkIn, s.checkOut))
    const line = lineOf(`hotel:${s.id}`)
    const allowed = line?.allowed ?? 0
    const gst = s.gstPaid ?? 0
    const gstAllowed = allowed > 0 && result.settingsUsed.hotelGstOnTop && s.billAttached ? gst : 0
    const paidPerNight = Math.round(s.amountPaid / nights)
    const short = line !== undefined && line.allowed < line.claimed
    const name = `${s.hotelName}, ${s.city}`
    return {
      title: `Hotel ${i + 1}: ${name}`,
      items: [
        { label: 'From date', value: slash(s.checkIn) },
        { label: 'To date', value: slash(s.checkOut) },
        { label: 'Number of days (nights stayed)', value: String(nights) },
        { label: 'Hotel or guest house name', value: name },
        {
          label: 'Daily lodging rate to claim (excluding taxes)', value: plain(Math.round((allowed - gstAllowed) / nights)),
          note: `${formatRupees(paidPerNight)} a night was paid.${short ? ` ${line!.reason}` : ''}`,
        },
        ...(gst > 0 ? [{ label: 'Taxes (GST) to claim', value: plain(gstAllowed), note: `${formatRupees(gst)} GST was paid.` }] : []),
      ],
    }
  })

  const taxi: Item[] = claim.localTaxi.map((t) => {
    const line = lineOf(`taxi:${t.id}`)
    const allowed = line?.allowed ?? 0
    return {
      label: `${slash(t.date)} · ${t.vehicleNo}`, value: plain(allowed),
      ...(line && allowed < t.amount ? { note: `${formatRupees(t.amount)} was paid. ${line.reason}` } : {}),
    }
  })

  const foodLines = result.lines.filter((l) => l.category === 'food')
  const food = {
    claimed: (foodLines.some((l) => l.allowed > 0) ? 'Yes' : 'No') as 'Yes' | 'No',
    days: foodLines.map((l) => ({ label: slash(l.date ?? ''), value: plain(l.allowed) })),
    total: plain(result.subtotals.food),
  }

  const net = result.netPayable
  const totals: Item[] = [
    { label: 'Total of the amounts above', value: plain(result.totalAllowedExact) },
    ...(result.settingsUsed.roundTotal ? [{ label: 'Total rounded to the rupee (as on the bill)', value: plain(result.totalAllowed) }] : []),
    { label: 'Advance', value: plain(result.advance) },
    { label: net < 0 ? 'Recoverable from the officer' : 'Net payable', value: plain(Math.abs(net)) },
  ]

  const by = (test: (id: string) => boolean) => result.checklist.filter((c) => test(c.id)).map((c) => c.text)
  const slots: { tag: string; what: string[] }[] = [
    { tag: 'BILL', what: ['This TA bill (use Download PDF)'] },
    { tag: 'TRAVEL', what: by((id) => /^(ticket|boarding|screenshot|permission):/.test(id)) },
    { tag: 'HOTEL', what: by((id) => id.startsWith('hotel:')) },
    { tag: 'TAXI', what: by((id) => id === 'taxi') },
    { tag: 'OTHER', what: [...by((id) => id === 'advance' || id === 'leave' || id.startsWith('flag:')), 'Tour programme approval or nomination (if any)'] },
  ]

  return {
    provisional: result.flags.filter((f) => f.decided === undefined).length,
    claimant: [
      { label: 'Name', value: o.name },
      { label: 'Designation', value: o.designation },
      { label: 'Pay level', value: String(o.payLevel) },
    ],
    claimantNote: 'PD code and Vendor code: choose them in PFMS (the Search Vendor pop-up). Type the same pay level as on your pay slip.',
    advance: [
      { label: 'Advance drawn', value: result.advance > 0 ? 'Yes' : 'No' },
      ...(result.advance > 0 ? [{ label: 'Advance amount', value: plain(result.advance), note: 'In PFMS, pick the claim reference number of the earlier advance claim.' }] : []),
    ],
    journeys,
    absenceNote: `Answer the Yes/No questions about R.H./C.L. and about not being in camp on Sundays and holidays yourself: this app does not ask them.${claim.other.leaveCombined ? ' You said leave was combined with the tour.' : ''}`,
    hotels,
    taxi,
    food,
    totals,
    documents: slots.filter((s) => s.what.length > 0).map((s, i) => ({ slot: i + 1, ...s })),
  }
}
