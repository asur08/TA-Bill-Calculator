import { describe, expect, test } from 'vitest'
import { cghsRate, itemLines, rateContextOf } from './items'
import { referralClaim, testRateBook } from './fixtures'
import type { MedClaim } from './types'

const book = testRateBook()
const tr = (o: Partial<MedClaim['treatment']>, c = referralClaim()) => ({ ...c, treatment: { ...c.treatment, ...o } })
const allowed = (c: MedClaim, b = book) => Object.fromEntries(itemLines(c, b).lines.map((l) => [l.id, l.allowed]))

describe('CGHS rates for each bill item', () => {
  test('the referral claim: package, consultations, test, room and medicines', () => {
    expect(allowed(referralClaim())).toEqual({ 'item:i1': 2700000, 'item:i2': 63000, 'item:i3': 60000, 'item:i4': 300000, 'item:i5': 125050 })
    const r = itemLines(referralClaim(), book)
    expect(r.lines[0].label).toBe('Laparoscopic cholecystectomy (P-101 × 1)')
    expect(r.lines[0].reason).toBe('CGHS rate Rs 27,000.00 × 1 (Tier II, NABH, Semi-private ward); paid Rs 35,000.00 → Rs 27,000.00')
    expect(r.flags).toEqual([])
    expect(r.warnings).toEqual([])
  })

  test('the rate of one unit', () => {
    const ctx = rateContextOf(referralClaim())
    expect(ctx).toEqual({ tier: 'II', hospitalKind: 'nabh', empanelled: true, type: 'referral', ward: 'semiPrivate' })
    expect(cghsRate(book.items[0], ctx)).toBe(2700000)
    expect(cghsRate(book.items[1], { ...ctx, ward: 'private' })).toBe(31500)
  })

  test('an emergency at a hospital not on the CGHS list is paid at non-NABH rates', () => {
    expect(allowed(tr({ empanelled: false, type: 'emergency', emergencyCertificate: true }))['item:i1']).toBe(2295000)
  })

  test('the lower of the entitled ward and the ward taken is used', () => {
    const general = allowed(tr({ wardTaken: 'general' }))
    expect(general['item:i1']).toBe(2565000)
    expect(general['item:i4']).toBe(150000)
    const low = referralClaim({ officer: { ...referralClaim().officer, basicPay: 3000000 } })
    const r = itemLines(tr({ wardTaken: 'private' }, low), book)
    expect(r.warnings.map((w) => w.message)).toEqual(['Stayed in a Private ward; entitled to General. Rates of the General ward are used.'])
    expect(r.lines.find((l) => l.id === 'item:i4')!.allowed).toBe(150000)
  })

  test('room rent over several days: per day up to the limit', () => {
    const c = referralClaim({ items: [{ id: 'r', group: 'room', code: '', description: 'Room', qty: 3, amountPaid: 1000000, billNo: '' }] })
    expect(allowed(c)).toEqual({ 'item:r': 900000 })
    const icu = referralClaim({ items: [{ id: 'u', group: 'icu', code: '', description: 'ICU', qty: 2, amountPaid: 1200000, billNo: '' }] })
    expect(allowed(icu)).toEqual({ 'item:u': 1080000 })
  })

  test('no rate list: coded items as paid, each with a question, and one notice', () => {
    const empty = { ...book, items: [] }
    const r = itemLines(referralClaim(), empty)
    expect(r.lines.find((l) => l.id === 'item:i1')!.allowed).toBe(3500000)
    expect(r.flags.map((f) => f.id)).toEqual(['code:i1', 'code:i2', 'code:i3'])
    expect(r.flags[0]).toMatchObject({ provisional: 'allow', lineIds: ['item:i1'], restricted: {} })
    expect(r.flags[0].question).toBe("No CGHS rate chosen for 'Laparoscopic cholecystectomy'. Pay as claimed?")
    expect(r.warnings.filter((w) => w.code === 'MED_NO_RATEBOOK')).toHaveLength(1)
  })

  test('an item without a code, and implants, are questions', () => {
    const c = referralClaim({ items: [
      { id: 'a', group: 'procedure', code: '', description: 'Dressing', qty: 1, amountPaid: 50000, billNo: '' },
      { id: 'b', group: 'implant', code: '', description: 'Stent', qty: 1, amountPaid: 9000000, billNo: '' },
    ] })
    const r = itemLines(c, book)
    expect(r.flags.map((f) => f.id)).toEqual(['code:a', 'item:b'])
    expect(r.flags[1].question).toBe("'Stent': is this admissible (implants at their CGHS ceiling rate)?")
    expect(r.lines.map((l) => l.allowed)).toEqual([50000, 9000000])
  })

  test('an "other" item is asked about without mentioning implants', () => {
    const c = referralClaim({ items: [{ id: 'o', group: 'other', code: '', description: 'Attendant bed', qty: 1, amountPaid: 50000, billNo: '' }] })
    expect(itemLines(c, book).flags[0].question).toBe("'Attendant bed': is this admissible?")
  })
})
