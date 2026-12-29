import LZString from 'lz-string'
import { describe, expect, test } from 'vitest'
import {
  compareWithPrinted, decodeBill, encodeBill, qrFit, snapshotOf, tabillFileName, type BillPayload,
} from './codec'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { level5AirClaim, test1Claim } from '../rules/fixtures'

const result = () => calculateClaim(test1Claim(), DEFAULT_SETTINGS)
const payload = (): BillPayload => ({ v: 1, claim: test1Claim(), printed: snapshotOf(result()) })
const wrap = (obj: unknown) => 'TAB1:' + LZString.compressToBase64(JSON.stringify(obj))

describe('encode and decode', () => {
  test('a bill survives the round trip exactly', () => {
    const back = decodeBill(encodeBill(payload()))
    expect(back.ok && back.payload.claim).toEqual(test1Claim())
    expect(back.ok && back.payload.printed).toEqual(snapshotOf(result()))
  })

  test('a shared hotel room survives the round trip, and its field names are shortened', () => {
    const c = test1Claim()
    c.hotelStays[0] = { ...c.hotelStays[0], billNo: 'HB-12', adultsOnBill: 2, roomOfficers: 2, seats: [1, 2] }
    const text = encodeBill({ ...payload(), claim: c })
    const back = decodeBill(text)
    expect(back.ok && back.payload.claim).toEqual(c)
    const json = LZString.decompressFromBase64(text.slice(5))
    for (const k of ['billNo', 'adultsOnBill', 'roomOfficers', 'seats']) expect(json).not.toContain(`"${k}"`)
  })

  test('one ticket for the team survives the round trip; a damaged one is refused', () => {
    const c = test1Claim()
    c.journeys[0] = { ...c.journeys[0], groupTicket: { total: 900000, officers: 3 } }
    const back = decodeBill(encodeBill({ ...payload(), claim: c }))
    expect(back.ok && back.payload.claim).toEqual(c)
    for (const bad of [{ total: '9000', officers: 3 }, { total: 900000 }, 'yes']) {
      const d = { ...c, journeys: [{ ...c.journeys[0], groupTicket: bad }] }
      expect(decodeBill(encodeBill({ ...payload(), claim: d as never })).ok).toBe(false)
    }
  })

  test('a shared hotel room with a damaged value is refused', () => {
    const c = test1Claim()
    for (const bad of [{ seats: ['1'] }, { roomOfficers: '2' }, { adultsOnBill: null }, { billNo: 12 }]) {
      const s = { ...c, hotelStays: [{ ...c.hotelStays[0], ...bad }] }
      expect(decodeBill(encodeBill({ ...payload(), claim: s as never })).ok).toBe(false)
    }
  })

  test('the text starts with TAB1: and is compressed base64', () => {
    const text = encodeBill(payload())
    expect(text.startsWith('TAB1:')).toBe(true)
    expect(text.length).toBeLessThan(JSON.stringify(payload()).length)
  })

  test('a file with a trailing newline or spaces still reads', () => {
    expect(decodeBill(`  ${encodeBill(payload())}\r\n`).ok).toBe(true)
  })

  test('a bill that arrives with decisions in it has them removed: only the checker can decide (a forged bill must not pass as sanctioned)', () => {
    const c = level5AirClaim()
    const forged = { ...c, decisions: { [`${c.journeys[0].id}:L5_AIR`]: 'allow' as const, [`${c.journeys[0].id}:AIR_AGENT`]: 'allow' as const } }
    const back = decodeBill(encodeBill({ v: 1, claim: forged, printed: snapshotOf(calculateClaim(forged, DEFAULT_SETTINGS)) }))
    expect(back.ok && back.payload.claim.decisions).toEqual({})
    expect(back.ok && back.payload.strippedDecisions).toBe(2)
  })

  test('a normal bill reports no stripped decisions', () => {
    const back = decodeBill(encodeBill(payload()))
    expect(back.ok && back.payload.strippedDecisions).toBe(0)
  })
})

describe('bad input gets a clear reason, never a crash (Review Focus 5)', () => {
  test('text that is not a bill', () => {
    expect(decodeBill('hello')).toEqual({ ok: false, reason: 'notABill' })
    expect(decodeBill('')).toEqual({ ok: false, reason: 'notABill' })
    expect(decodeBill('https://example.com/')).toEqual({ ok: false, reason: 'notABill' })
  })

  test('a damaged scan', () => {
    expect(decodeBill('TAB1:@@@@')).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeBill('TAB1:')).toEqual({ ok: false, reason: 'damaged' })
    const text = encodeBill(payload())
    expect(decodeBill(text.slice(0, text.length - 40))).toEqual({ ok: false, reason: 'damaged' })
  })

  test('a bill from a newer version of the app', () => {
    expect(decodeBill(wrap({ v: 2 }))).toEqual({ ok: false, reason: 'newerVersion' })
    expect(decodeBill('TAB2:abc')).toEqual({ ok: false, reason: 'newerVersion' })
    const newerClaim = { ...payload(), claim: { ...test1Claim(), schemaVersion: 3 } }
    expect(decodeBill(wrap(newerClaim))).toEqual({ ok: false, reason: 'newerVersion' })
    for (const kind of ['transfer', 'training', 'ltc']) {
      expect(decodeBill(wrap({ ...payload(), claim: { ...test1Claim(), kind } }))).toEqual({ ok: false, reason: 'newerVersion' })
    }
  })

  test('a kind of claim this app will never make is damaged, not "newer version"', () => {
    expect(decodeBill(wrap({ ...payload(), claim: { ...test1Claim(), kind: 'banana' } }))).toEqual({ ok: false, reason: 'damaged' })
  })

  test('valid JSON with the wrong shape is damaged, not a crash later', () => {
    const p = JSON.parse(JSON.stringify(payload()))
    const broken = (edit: (x: any) => void) => { const c = JSON.parse(JSON.stringify(p)); edit(c); return decodeBill(wrap(c)) }
    expect(broken((x) => { x.claim.journeys[0].from = 5 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.officer = null })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { delete x.claim.journeys })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.hotelStays[0].amountPaid = '240000' })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.decisions = { a: 'maybe' } })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { delete x.printed })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.printed.lines = [{ id: 1 }] })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.printed.settings.xClass.citiesKey = 5 })).toEqual({ ok: false, reason: 'damaged' })
    // values the engine cannot handle are refused at the door
    expect(broken((x) => { x.claim.officer.payLevel = 0 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.officer.payLevel = 19 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.officer.payLevel = 7.5 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].trainType = 'rocket' })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].airPermission = 'maybe' })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].mode = 'boat' })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].reportingTime = 5 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.other.purpose = 1 })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].local = 'yes' })).toEqual({ ok: false, reason: 'damaged' })
    expect(broken((x) => { x.claim.journeys[0].localKm = '14' })).toEqual({ ok: false, reason: 'damaged' })
    expect(wrap([1, 2, 3])).toBeTruthy()
    expect(decodeBill(wrap([1, 2, 3]))).toEqual({ ok: false, reason: 'damaged' })
    expect(decodeBill(wrap(null))).toEqual({ ok: false, reason: 'damaged' })
  })

  test('optional fields may be missing', () => {
    const p = JSON.parse(JSON.stringify(payload()))
    delete p.claim.hotelStays[0].gstPaid
    delete p.claim.journeys[0].km
    expect(decodeBill(wrap(p)).ok).toBe(true)
  })
})

describe('compact wire format', () => {
  const fullClaim = () => {
    const c = test1Claim()
    c.journeys[0] = { ...c.journeys[0], bookingAgent: 'IRCTC', boardingPassAttached: true, entitledClassFare: 100, airPermission: 'yes', km: 5, notifiedRatePerKm: 10, trainType: 'premium', railConnected: true, reportingTime: '2026-01-18T12:00', local: true, localKm: 14 }
    c.other = { ...c.other, purpose: 'Audit of Bengaluru unit' }
    c.hotelStays[0] = { ...c.hotelStays[0], gstPaid: 100 }
    c.localTaxi[0] = { ...c.localTaxi[0], km: 12 }
    c.decisions = { '~a:L5_AIR': 'allow', 'out:AIR_AGENT': 'restrict' }
    return c
  }
  const unpackedJson = (text: string) => JSON.parse(LZString.decompressFromBase64(text.slice(5))!)

  test('field names are abbreviated on the wire, but nothing is lost', () => {
    const c = fullClaim()
    const text = encodeBill({ v: 1, claim: c, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) })
    const wire = JSON.stringify(unpackedJson(text))
    for (const longName of ['"journeys"', '"departure"', '"hotelStays"', '"travelClass"', '"railConnected"', '"citiesKey"', '"totalAllowed"', '"reportingTime"', '"purpose"', '"local"', '"localKm"']) {
      expect(wire).not.toContain(longName)
    }
    const back = decodeBill(text)
    expect(back.ok && back.payload.claim).toEqual({ ...c, decisions: {} }) // everything else comes back; decisions are dropped on arrival
  })

  test('keys inside the decisions list are never abbreviated or expanded', () => {
    const c = fullClaim()
    const text = encodeBill({ v: 1, claim: c, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) })
    expect(JSON.stringify(unpackedJson(text))).toContain('"~a:L5_AIR"') // written untouched ...
    expect(JSON.stringify(unpackedJson(text))).toContain('"out:AIR_AGENT"')
    const back = decodeBill(text) // ... and read without breaking the bill, then dropped
    expect(back.ok && back.payload.strippedDecisions).toBe(2)
    expect(back.ok && back.payload.claim.decisions).toEqual({})
  })

  test('the printed settings are a short fingerprint, not the whole city list', () => {
    const snap = snapshotOf(result())
    expect(snap.settings).toEqual({ roundTotal: true, xClass: { enabled: true, applyMultiplier: false, citiesKey: expect.any(String) }, hotelGstOnTop: true })
    expect(snap.settings.xClass.citiesKey.length).toBeLessThanOrEqual(8)
  })
})

describe('QR fit', () => {
  test('a normal claim fits in one QR code, with room to spare', () => {
    const r = qrFit(encodeBill(payload()), DEFAULT_SETTINGS.qrMaxVersion)
    expect(r.fits).toBe(true)
    expect(r.version).toBeGreaterThan(0)
    expect(r.version).toBeLessThanOrEqual(26)
  })

  test('a Level 5 claim with a flight fits easily', () => {
    const c = level5AirClaim()
    const text = encodeBill({ v: 1, claim: c, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) })
    expect(qrFit(text, DEFAULT_SETTINGS.qrMaxVersion).version).toBeLessThanOrEqual(22)
  })

  test('a claim that is too big does not fit, and does not throw', () => {
    expect(qrFit('TAB1:' + 'x'.repeat(5000), 25).fits).toBe(false)
    expect(qrFit('TAB1:' + 'x'.repeat(200), 25).fits).toBe(true)
  })

  test('a lower limit makes a medium claim stop fitting', () => {
    const text = encodeBill(payload())
    expect(qrFit(text, 2).fits).toBe(false)
  })
})

describe('file name', () => {
  test('TA-<employee id>-<first date>.tabill', () => {
    expect(tabillFileName(test1Claim())).toBe('TA-E1001-2026-01-18.tabill')
  })
  test('unsafe characters in the employee ID are replaced', () => {
    const c = test1Claim()
    c.officer.employeeId = 'CBIC/KOC 22'
    expect(tabillFileName(c)).toBe('TA-CBIC_KOC_22-2026-01-18.tabill')
  })
  test('with no employee ID the officer\'s name is used, and with neither, "officer"', () => {
    const c = test1Claim()
    c.officer.employeeId = ''
    c.officer.name = 'A. Nair'
    expect(tabillFileName(c)).toBe('TA-A._Nair-2026-01-18.tabill')
    c.officer.name = ''
    expect(tabillFileName(c)).toBe('TA-officer-2026-01-18.tabill')
  })
})

describe('compareWithPrinted', () => {
  test('an untouched bill has no differences', () => {
    const d = compareWithPrinted(snapshotOf(result()), result(), DEFAULT_SETTINGS)
    expect(d).toEqual({ same: true, lineDiffs: [], totalDiff: null, settingDiffs: [] })
  })

  test('a tampered total is caught with both figures', () => {
    const tampered = { ...snapshotOf(result()), totalAllowed: 600000 }
    expect(compareWithPrinted(tampered, result(), DEFAULT_SETTINGS).totalDiff).toEqual({ printed: 600000, recalculated: 511900 })
    expect(compareWithPrinted(tampered, result(), DEFAULT_SETTINGS).same).toBe(false)
  })

  test('a changed line is caught with its label', () => {
    const snap = snapshotOf(result())
    snap.lines = snap.lines.map((l) => (l.id.startsWith('hotel:') ? { ...l, allowed: 240000 } : l))
    const d = compareWithPrinted(snap, result(), DEFAULT_SETTINGS)
    expect(d.lineDiffs).toHaveLength(1)
    expect(d.lineDiffs[0]).toMatchObject({ id: 'hotel:h1', printed: 240000, recalculated: 187500 })
    expect(d.lineDiffs[0].label).toMatch(/Hotel/)
  })

  test('a line only on one side is shown with null on the other', () => {
    const snap = snapshotOf(result())
    snap.lines = [...snap.lines.slice(1), { id: 'taxi:extra', allowed: 5000 }]
    const d = compareWithPrinted(snap, result(), DEFAULT_SETTINGS)
    const ids = d.lineDiffs.map((x) => x.id).sort()
    expect(ids).toEqual(['fare:out', 'taxi:extra'].sort())
    expect(d.lineDiffs.find((x) => x.id === 'taxi:extra')).toMatchObject({ printed: 5000, recalculated: null })
    expect(d.lineDiffs.find((x) => x.id === 'fare:out')).toMatchObject({ printed: null, recalculated: 0 })
  })

  test('different settings are listed so the checker can see why figures differ', () => {
    const d = compareWithPrinted(snapshotOf(result()), result(), { ...DEFAULT_SETTINGS, roundTotal: false })
    expect(d.settingDiffs).toHaveLength(1)
    expect(d.settingDiffs[0]).toMatch(/round/i)
  })

  test('the X-class city list, the 25% tick, the GST tick and the rates version are compared too', () => {
    const s = { ...DEFAULT_SETTINGS, hotelGstOnTop: false, xClass: { ...DEFAULT_SETTINGS.xClass, applyMultiplier: true, cities: ['Delhi'] } }
    expect(compareWithPrinted(snapshotOf(result()), result(), s).settingDiffs).toHaveLength(3)
    const snap = { ...snapshotOf(result()), ratesVersion: 'rates-2027-01-01' }
    expect(compareWithPrinted(snap, result(), DEFAULT_SETTINGS).settingDiffs[0]).toMatch(/rates-2027-01-01/)
  })

  test('the QR size limit is not a calculation setting and is ignored', () => {
    expect(compareWithPrinted(snapshotOf(result()), result(), { ...DEFAULT_SETTINGS, qrMaxVersion: 10 }).settingDiffs).toEqual([])
  })
})
