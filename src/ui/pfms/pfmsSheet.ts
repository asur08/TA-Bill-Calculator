/**
 * What to enter in the PFMS e-Claim form "RPR-14 TA - Tour", part by part, in the order and the words of that form
 * (Claimant Details, Claim Details, Journey Details, Date Of Absence, Daily Allowance On Tour, document checklist,
 * certifications, five document rows). Pure: the screen only lays this out. Every amount is what the calculator allows,
 * never what was merely claimed. The form's own screen hides the rows that appear when a Yes/No answer is Yes, so the
 * journey, hotel, camp-station and food rows follow a published guide and may differ a little from PFMS.
 */
import {
  CLASS_NAMES, daysBetween, fareOf, officersInRoom, splitShare, formatRupees, samePlace, type Claim, type ClaimResult, type Journey, type Paise,
} from '../../rules'

/** One thing to type or pick in PFMS. An empty `value` means this app does not have it. */
export interface Item { label: string; value: string; note?: string }

export interface Group { title: string; items: Item[]; warning?: string }

/** One of the five document rows: what to type in "Document Description", the file name tag, and what goes in the PDF. */
export interface DocumentSlot { slot: number; tag: string; description: string; what: string[] }

/** One box of "Uploaded Supporting Document Checklist": tick it or leave it blank, and why. */
export interface ChecklistBox { label: string; tick: boolean; why: string }

export interface Certification { text: string; required: boolean }

export interface PfmsSheet {
  /** Decisions still pending: the amounts may change, so the sheet should not be entered yet. */
  provisional: number
  claimant: Item[]
  claimantNote: string
  claim: Item[]
  journeys: {
    performed: Item
    rows: (Group & { warning: string })[]
    byRoadRail: Item
    railRows: Group[]
  }
  absence: Item[]
  freeBoard: Item
  hotel: { has: Item; stays: Group[] }
  camp: { has: Item; days: Item[] }
  food: { has: Item; days: Item[]; total: Item }
  totals: Item[]
  checklist: ChecklistBox[]
  certifications: Certification[]
  documents: DocumentSlot[]
}

const slash = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
const time = (dt: string) => dt.slice(11, 16)
/** Amounts as plain numbers (no Rs, no commas), so they can be typed or pasted into a number box. */
export const plain = (p: Paise) => (p / 100).toFixed(2)
/** Pay as PFMS's "Pay" box takes it: whole rupees when there are no paise. */
const pay = (p: Paise) => (p % 100 === 0 ? String(p / 100) : plain(p))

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
  const yesNo = (label: string, yes: boolean): Item => ({ label, value: yes ? 'Yes' : 'No' })

  const sorted = [...claim.journeys].sort((a, b) => (a.departure < b.departure ? -1 : a.departure > b.departure ? 1 : 0))

  const rows = sorted.map((j, i) => {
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
        ...(line && allowed !== fareOf(j) ? { note: `${fareOf(j) > 0 ? `${formatRupees(fareOf(j))} was paid. ` : ''}${line.reason}` } : {}),
      },
    ]
    return { title: `Journey ${i + 1}: ${j.from} to ${j.to}`, items, warning: m.warning }
  })

  const railRows: Group[] = sorted
    .filter((j) => j.mode === 'road' && j.railConnected)
    .map((j, i) => ({
      title: `Road journey ${i + 1}: ${j.from} to ${j.to}`,
      items: [
        { label: 'Date', value: slash(j.departure.slice(0, 10)) },
        { label: 'From', value: j.from },
        { label: 'To', value: j.to },
        { label: 'Fare paid', value: plain(lineOf(`fare:${j.id}`)?.allowed ?? 0) },
      ],
    }))

  const stays: Group[] = claim.hotelStays.map((s, i) => {
    const nights = Math.max(1, daysBetween(s.checkIn, s.checkOut))
    const line = lineOf(`hotel:${s.id}`)
    const allowed = line?.allowed ?? 0
    // In a shared room the officer claims an equal share: of the room and of the GST.
    const sharing = officersInRoom(s)
    const gst = splitShare(s.gstPaid ?? 0, sharing)
    const gstAllowed = allowed > 0 && result.settingsUsed.hotelGstOnTop && s.billAttached ? gst : 0
    const paidPerNight = Math.round(s.amountPaid / nights)
    const sharePerNight = Math.round(splitShare(s.amountPaid, sharing) / nights)
    const paidNote = sharing > 1
      ? `Your share: ${formatRupees(sharePerNight)} a night (1/${sharing} of the ${formatRupees(paidPerNight)} a night paid for the room).`
      : `${formatRupees(paidPerNight)} a night was paid.`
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
          note: `${paidNote}${short ? ` ${line!.reason}` : ''}`,
        },
        ...(gst > 0 ? [{
          label: 'Taxes (GST) to claim', value: plain(gstAllowed),
          note: sharing > 1 ? `Your share of the ${formatRupees(s.gstPaid ?? 0)} GST paid (1/${sharing}).` : `${formatRupees(gst)} GST was paid.`,
        }] : []),
      ],
    }
  })

  const campDays: Item[] = claim.localTaxi.map((t) => {
    const line = lineOf(`taxi:${t.id}`)
    const allowed = line?.allowed ?? 0
    return {
      label: `${slash(t.date)} · ${t.vehicleNo}`, value: plain(allowed),
      ...(line && allowed < t.amount ? { note: `${formatRupees(t.amount)} was paid. ${line.reason}` } : {}),
    }
  })

  const foodLines = result.lines.filter((l) => l.category === 'food')

  const net = result.netPayable
  const totals: Item[] = [
    { label: 'Total of the amounts above', value: plain(result.totalAllowedExact) },
    ...(result.settingsUsed.roundTotal ? [{ label: 'Total rounded to the rupee (as on the bill)', value: plain(result.totalAllowed) }] : []),
    { label: 'Advance', value: plain(result.advance) },
    { label: 'Total amount claimed less advance taken', value: plain(net) },
  ]

  const has = (test: (j: Journey) => boolean) => claim.journeys.some(test)
  const higherClass = result.lines.some((l) => l.category === 'fare' && (l.ruleId === 'FARE_HIGHER_CLASS' || l.ruleId === 'FARE_L5_AIR'))
  const checklist: ChecklistBox[] = [
    { label: 'Ticket', tick: has((j) => j.travelClass !== 'deptVehicle'), why: has((j) => j.travelClass !== 'deptVehicle') ? 'You have tickets or fares to show.' : 'Only department-vehicle journeys: no ticket.' },
    { label: 'Hotel Voucher', tick: claim.hotelStays.length > 0, why: claim.hotelStays.length > 0 ? 'You are claiming a hotel stay.' : 'No hotel stay.' },
    { label: 'Boarding pass in case of Journey by Air or requisite certificate', tick: has((j) => j.mode === 'air'), why: has((j) => j.mode === 'air') ? 'You flew.' : 'No journey by air.' },
    { label: 'Travelling at the camp station', tick: claim.localTaxi.length > 0, why: claim.localTaxi.length > 0 ? 'You are claiming local taxi.' : 'No local taxi.' },
    { label: 'Approved tour programme / Transfer Order', tick: true, why: 'Every tour needs its approved tour programme or order.' },
    {
      label: 'If the journey(s) by higher class accomodation has been performed with the approval of the competent authority, a copy of the approval may be attached',
      tick: higherClass, why: higherClass ? 'A journey was above the entitled class, or a flight by a Level 5 or below officer.' : 'No journey above the entitled class.',
    },
    {
      label: 'Self-Certification in case there is no public transport available in a particular stretch of journey from nearest airport/railway station/bus depot upto the declared place and travelled by private vehicles',
      tick: has((j) => j.travelClass === 'ownCar' || j.travelClass === 'ownTwoWheeler'),
      why: has((j) => j.travelClass === 'ownCar' || j.travelClass === 'ownTwoWheeler') ? 'You used your own vehicle.' : 'No journey in your own vehicle.',
    },
  ]

  const by = (test: (id: string) => boolean) => result.checklist.filter((c) => test(c.id)).map((c) => c.text)
  const slots: { tag: string; description: string; what: string[] }[] = [
    { tag: 'BILL', description: 'TA bill', what: ['This TA bill (use Download PDF)'] },
    { tag: 'TRAVEL', description: 'Tickets and boarding passes', what: by((id) => /^(ticket|boarding|screenshot|permission):/.test(id)) },
    { tag: 'HOTEL', description: 'Hotel bills', what: by((id) => id.startsWith('hotel:')) },
    { tag: 'TAXI', description: 'Taxi certificate', what: by((id) => id === 'taxi') },
    { tag: 'OTHER', description: 'Tour programme and other documents', what: [...by((id) => id === 'advance' || id === 'leave' || id.startsWith('flag:')), 'Tour programme approval or nomination (if any)'] },
  ]

  const places = sorted.map((j) => j.to.trim()).filter((p, i, all) => p !== '' && !samePlace(p, o.headquarters) && all.findIndex((q) => samePlace(q, p)) === i)

  return {
    provisional: result.flags.filter((f) => f.decided === undefined).length,
    claimant: [
      { label: 'Vendor/Employee Name', value: o.name },
      o.employeeId.trim() !== ''
        ? { label: 'Employee Code', value: o.employeeId.trim() }
        : { label: 'Employee Code', value: '', note: 'Not entered in this app (it is optional here). Type it in PFMS if PFMS asks for it.' },
      { label: 'Designation', value: o.designation },
      { label: 'Pay', value: pay(o.basicPay), note: 'Basic pay, as on your pay slip.' },
      { label: 'Pay Level', value: String(o.payLevel), note: 'Type the same level as on your pay slip.' },
      { label: 'Place of Posting', value: o.headquarters },
    ],
    claimantNote: 'Vendor Unique Code (Search Vendor), Bank Account No., Mobile No., Email ID and Name of Office: choose or type them in PFMS. This app does not hold them.',
    claim: [
      { label: 'Reference No.', value: '', note: 'Pick the claim reference number you generated in PFMS (e-Claim, then Generate Claim Reference No.).' },
      { label: 'Head Quarters', value: o.headquarters },
      { label: 'Places to be Visited', value: places.join(', ') },
      yesNo('Advance Drawn', result.advance > 0),
      ...(result.advance > 0 ? [{ label: 'Advance amount', value: plain(result.advance), note: 'In PFMS, pick the claim reference number of the earlier advance claim.' }] : []),
    ],
    journeys: {
      performed: yesNo('Details of journey(s) performed by the Govt. employee', rows.length > 0),
      rows,
      byRoadRail: yesNo('Details of journey(s) performed by road between places connected by rail', railRows.length > 0),
      railRows,
    },
    absence: [
      { label: '(i) R.H. and C.L', value: 'No', note: `PFMS starts at No. Change it if it applies to you.${claim.other.leaveCombined ? ' You said leave was combined with the tour.' : ''}` },
      { label: '(ii) Not being actually in camp on Sundays and Holidays', value: 'No', note: 'PFMS starts at No. Change it if it applies to you.' },
    ],
    freeBoard: { label: 'Dates on which free board and/or lodging provided by the state or any other organization financed by State funds', value: 'No' },
    hotel: { has: yesNo('Whether stay in Hotel/Guest House/Others', stays.length > 0), stays },
    camp: { has: yesNo('Travelling Charges at the Camp Station', campDays.length > 0), days: campDays },
    food: {
      has: yesNo('Food charges, if applicable', foodLines.some((l) => l.allowed > 0)),
      days: foodLines.map((l) => ({ label: slash(l.date ?? ''), value: plain(l.allowed) })),
      total: { label: 'Total food', value: plain(result.subtotals.food) },
    },
    totals,
    checklist,
    certifications: [
      { text: 'The information as given above is true to the best of my knowledge and belief.', required: true },
      { text: 'I further declare that I have neither claimed nor I will claim part or full of this claim for this journey from any other source/office.', required: true },
      { text: 'Certified that I was neither allowed free transit by Rail under free pass nor otherwise provided with means of communication at expense of the State or Local Bodies journey for which T.A. has been claimed in the bill.', required: false },
      { text: 'Certified that I actually travelled by the class for which TA has been claimed in this bill.', required: false },
      { text: 'I was actually not marely constructively in camp on Sundays and Holidays for which daily allowance is claimed', required: false },
      { text: 'I was not absent on casual leave during the period for which daily allowance has been claimed', required: false },
      { text: 'I did not perform the road journey for which the kilometer allowance has been claimed at the higher rates prescribed in SR 46 by taking a single seat in a taxi or bus or lorry plying for hire.', required: false },
    ],
    documents: slots.filter((s) => s.what.length > 0).map((s, i) => ({ slot: i + 1, ...s })),
  }
}
