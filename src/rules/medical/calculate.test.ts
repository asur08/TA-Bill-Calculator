import { describe, expect, test } from 'vitest'
import { calculateMedical } from './calculate'
import { cghsItem, medClaim, realBook } from './fixtures'
import type { MedClaim, MedItem } from './types'

const calc = (c: MedClaim) => calculateMedical(c, realBook)
const line = (c: MedClaim, id: string) => calc(c).lines.find((l) => l.id === `item:${id}`)!
const free = (kind: MedItem['kind'], billed: number, id = kind): MedItem => ({ id, kind, code: '', description: 'Medicines from the hospital pharmacy', date: '', qty: 1, billed, mode: 'normal' })
const codes = (c: MedClaim) => calc(c).warnings.map((w) => w.code)

describe('the worked claim', () => {
  test('basic pay Rs 45,000, NABH, AG001 billed Rs 60,000 → Rs 47,700', () => {
    const r = calc(medClaim())
    expect(r.errors).toEqual([])
    const l = r.lines[0]
    expect(l).toMatchObject({ code: 'AG001', claimed: 6000000, rate: 4770000, allowed: 4770000, pending: false })
    expect(l.reason).toBe('CGHS rate Rs 47,700.00 × 1 (Tier II Kochi, NABH, Semi-private ward (entitled)); billed Rs 60,000.00 → allowed Rs 47,700.00')
    expect(r.totalClaimed).toBe(6000000)
    expect(r.totalAllowed).toBe(4770000)
    expect(r.difference).toBe(1230000)
    expect(r.pendingCount).toBe(0)
  })

  test('the same patient in a private ward still gets the entitled ward rate', () => {
    const l = line(medClaim({ wardStayed: 'PRIVATE' }), 'ag001')
    expect(l.allowed).toBe(4770000)
    expect(l.reason).toContain('Stayed in a Private ward; entitled to Semi-private: the Semi-private rate is used')
  })

  test('a lower ward gets the lower rate; a bill below the rate is paid as billed', () => {
    expect(line(medClaim({ wardStayed: 'GENERAL' }), 'ag001').allowed).toBe(4531500)
    expect(line(medClaim({ items: [cghsItem('AG001', 4000000)] }), 'ag001').allowed).toBe(4000000)
  })
})

describe('several procedures', () => {
  test('same sitting: 1st 100%, 2nd 50%, ordered by highest rate first', () => {
    const items = [cghsItem('OG002', 3150000), cghsItem('AG001', 4770000, { mode: 'sameSitting' })]
    const r = calc(medClaim({ items }))
    expect(r.lines.map((l) => [l.code, l.allowed])).toEqual([['OG002', 1575000], ['AG001', 4770000]])
    expect(r.lines[0].reason).toContain('procedure 2 of 2 in the same sitting on 01.06.2026: 50% of Rs 31,500.00 = Rs 15,750.00')
    expect(r.lines[1].reason).toContain('procedure 1 of 2 in the same sitting on 01.06.2026: 100%')
    expect(r.totalAllowed).toBe(6345000)
  })

  test('a third procedure in the sitting gets 25%', () => {
    const items = [cghsItem('AG001', 4770000), cghsItem('OG002', 3150000, { mode: 'sameSitting' }), cghsItem('TMH001', 450000, { mode: 'sameSitting' })]
    expect(calc(medClaim({ items })).lines.map((l) => l.allowed)).toEqual([4770000, 1575000, 112500])
  })

  test('other side 100% + 50%; within an earlier package period 75%', () => {
    const items = [cghsItem('AG001', 4770000), cghsItem('AG001', 4770000, { id: 'side', mode: 'otherSide' }), cghsItem('OG002', 3150000, { mode: 'inPackage', date: '2026-06-03' })]
    const r = calc(medClaim({ items }))
    expect(r.lines.map((l) => l.allowed)).toEqual([4770000, 2385000, 2362500])
    expect(r.lines[1].reason).toContain('other side of the same surgery: 50%')
    expect(r.lines[2].reason).toContain('within the package period of an earlier procedure: 75%')
  })
})

describe('items that need the checker', () => {
  test('an unlisted code is pending and not in the total', () => {
    const r = calc(medClaim({ items: [cghsItem('AG001', 6000000), cghsItem('IMAG01U100', 900000)] }))
    const l = r.lines[1]
    expect(l).toMatchObject({ pending: true, allowed: null, rate: null })
    expect(l.reason).toBe('Unlisted in the CGHS list: needs checker decision')
    expect(r.totalAllowed).toBe(4770000)
    expect(r.pendingCount).toBe(1)
    expect(r.pendingClaimed).toBe(900000)
    expect(r.difference).toBe(1230000)
  })

  test('a GST note and free-entry lines are pending; the checker decides them', () => {
    const c = medClaim({ items: [cghsItem('IMCP01', 2500000), free('medicine', 125050), free('implant', 50000), free('other', 1000)] })
    const r = calc(c)
    expect(r.lines.every((l) => l.pending)).toBe(true)
    expect(r.lines[0].reason).toBe('CGHS list note "Rs 23,625(Inclusive of GST)": needs checker decision')
    expect(r.lines[1].reason).toBe('Medicines: needs checker decision')
    expect(r.totalAllowed).toBe(0)
    const decided = calc({ ...c, decisions: { 'item:imcp01': 2362500, 'item:medicine': 125050 } })
    expect(decided.lines[0]).toMatchObject({ pending: false, allowed: 2362500, decided: true })
    expect(decided.totalAllowed).toBe(2487600)
    expect(decided.pendingCount).toBe(2)
  })
})

describe('hospital and city', () => {
  test('not on the CGHS list (emergency): NON NABH rate or the bill, whichever is less', () => {
    const c = medClaim({ hospitalType: 'notListed' })
    expect(line(c, 'ag001').allowed).toBe(4054500)
    expect(line(c, 'ag001').reason).toContain('NON NABH rate (hospital not on the CGHS list, emergency)')
    expect(calc(c).checklist.map((i) => i.id)).toContain('emergency')
  })

  test('not on the CGHS list but NABH-accredited (emergency): NABH rate or the bill, whichever is less', () => {
    const c = medClaim({ hospitalType: 'notListedNabh' })
    expect(line(c, 'ag001').allowed).toBe(4770000)
    expect(line(c, 'ag001').reason).toContain('NABH rate (hospital not on the CGHS list but NABH-accredited, emergency)')
    expect(calc(c).checklist.map((i) => i.id)).toContain('emergency')
    expect(calc(c).checklist.map((i) => i.id)).not.toContain('referral')
  })

  test('the KIMS caesarean claim: OG005 at the NABH semi-private rate of Thiruvananthapuram is Rs 56,700', () => {
    const c = medClaim({ hospitalType: 'notListedNabh', city: 'Thiruvananthapuram', admitted: '2026-01-27', discharged: '2026-02-02', items: [cghsItem('OG005', 14468007)] })
    expect(calc(c).totalAllowed).toBe(5670000)
  })

  test('a government hospital is paid as billed (TO CONFIRM)', () => {
    const l = line(medClaim({ hospitalType: 'government' }), 'ag001')
    expect(l).toMatchObject({ allowed: 6000000, rate: null })
    expect(l.reason).toBe('Government hospital: paid as billed (TO CONFIRM)')
  })

  test('CS(MA) outside a CGHS city uses the nearest CGHS city with loaded rates', () => {
    const l = line(medClaim({ scheme: 'csma', city: 'Thiruvananthapuram' }), 'ag001')
    expect(l.allowed).toBe(4770000)
    expect(l.reason).toContain('Tier II Thiruvananthapuram (nearest CGHS city)')
  })

  test('a city without loaded rates cannot be worked out', () => {
    expect(calc(medClaim({ city: 'Chennai' })).errors.map((e) => e.message)).toContain('Rates for this city are not loaded yet. Ask your accounts section.')
  })
})

describe('stay, ward charges and ICU', () => {
  const medical = (items: MedItem[], o: Partial<MedClaim> = {}) => medClaim({ items, ...o })

  test('WC001 for a stay with no package; ICU days already include room rent', () => {
    const c = medical([cghsItem('WC001', 1200000, { qty: 4 }), cghsItem('CC001', 1080000, { qty: 2 })])
    const r = calc(c)
    expect(r.lines.map((l) => l.allowed)).toEqual([600000, 1080000])
    expect(r.lines[0].reason).toContain('2 ICU day(s) (CC001/CC007 include room rent): WC001 allowed for 2 of 4 days (TO CONFIRM)')
    expect(r.lines[1].reason).toContain('includes room rent (TO CONFIRM against the order dt 03.10.2025)')
  })

  test('WC001 inside a package period goes to the checker', () => {
    const r = calc(medical([cghsItem('AG001', 4770000), cghsItem('WC001', 300000, { qty: 1 })]))
    expect(r.lines[1]).toMatchObject({ pending: true, allowed: null })
    expect(r.lines[1].reason).toBe('Ward charges during a package period are part of the package: needs checker decision (TO CONFIRM)')
  })

  test('days beyond the package: the checker decides', () => {
    expect(calc(medical([cghsItem('AG001', 4770000)], { discharged: '2026-06-11' })).warnings.find((w) => w.code === 'MED_BEYOND_PACKAGE')?.message)
      .toBe('Stay of 10 days is 3 days beyond the 7-day package of AG001: the checker decides those days (TO CONFIRM)')
    expect(calc(medical([cghsItem('OG002', 3150000)])).stay).toEqual({ days: 4, packageDays: 3, packageCode: 'OG002' })
    expect(calc(medical([cghsItem('TMH001', 450000)])).stay?.packageDays).toBe(12)
  })
})

describe('warnings, rounding and errors', () => {
  test('a code twice on the same date, and a bill more than 3 times the rate', () => {
    expect(codes(medClaim({ items: [cghsItem('CN001', 35000), cghsItem('CN001', 35000, { id: 'b' })] }))).toContain('MED_SAME_CODE_DATE')
    expect(codes(medClaim({ items: [cghsItem('LB055', 20000)] }))).toContain('MED_HIGH_BILL')
    expect(codes(medClaim())).not.toContain('MED_HIGH_BILL')
  })

  test('lines keep paise; the total is rounded to the rupee', () => {
    const r = calc(medClaim({ hospitalType: 'NON_NABH', wardStayed: 'GENERAL', items: [cghsItem('OG002', 3000000)] }))
    expect(r.lines[0].allowed).toBe(2543625)
    expect(r.totalAllowedExact).toBe(2543625)
    expect(r.totalAllowed).toBe(2543600)
    expect(r.netPayable).toBe(2543600)
  })

  test('discharge before admission, an unknown code, and an OPD claim', () => {
    expect(calc(medClaim({ discharged: '2026-05-30' })).errors.map((e) => e.message)).toContain('Discharge cannot be before admission')
    expect(calc(medClaim({ items: [cghsItem('ZZ999', 100)] })).errors.map((e) => e.message)).toContain('ZZ999 is not in the CGHS rate list of 13.10.2025')
    const opd = calc(medClaim({ visit: 'opd', admitted: '', discharged: '', opdDate: '2026-06-02', items: [cghsItem('CN001', 50000), cghsItem('LB055', 3600)] }))
    expect(opd.lines.map((l) => l.allowed)).toEqual([35000, 3600])
    expect(opd.stay).toBeNull()
  })

  test('the checklist of papers', () => {
    expect(calc(medClaim()).checklist.map((i) => i.id)).toEqual(['claimForm', 'card', 'discharge', 'bills', 'receipts', 'referral'])
    expect(calc(medClaim({ scheme: 'csma', hospitalType: 'notListed' })).checklist.map((i) => i.id)).toEqual(['claimForm', 'card', 'discharge', 'bills', 'receipts', 'emergency', 'permission'])
  })

  test('the same claim always gives the same result', () => {
    expect(calc(medClaim())).toEqual(calc(medClaim()))
  })
})
