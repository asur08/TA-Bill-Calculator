import { describe, expect, test } from 'vitest'
import { fareLines, journeyInputs } from './fares'
import { airJourney, journey, level5AirClaim, makeClaim, trainJourney } from './fixtures'
import type { Claim, Journey } from './types'

const claimOf = (level: number, j: Journey, decisions: Claim['decisions'] = {}): Claim =>
  makeClaim({ officer: { payLevel: level }, journeys: [j], decisions })
const allowedOf = (c: Claim) => fareLines(c).lines[0].allowed

describe('air and rail fares by entitlement (OM para 2 A(i), A(ii))', () => {
  test('lower class than entitled: the actual fare', () => {
    const [line] = fareLines(claimOf(7, trainJourney({ travelClass: '3AC', farePaid: 90000 }))).lines
    expect(line.allowed).toBe(90000)
    expect(line.ruleId).toBe('FARE_ENTITLED')
    expect(line.claimed).toBe(90000)
  })

  test('the entitled class itself: the actual fare', () => {
    expect(allowedOf(claimOf(7, trainJourney({ travelClass: '2AC', farePaid: 120000 })))).toBe(120000)
  })

  test('higher class than entitled: the entitled-class fare', () => {
    const [line] = fareLines(claimOf(7, trainJourney({ travelClass: '1AC', farePaid: 300000, entitledClassFare: 180000 }))).lines
    expect(line.allowed).toBe(180000)
    expect(line.ruleId).toBe('FARE_HIGHER_CLASS')
    expect(line.reason).toMatch(/Rs 3,000\.00.*Rs 1,800\.00/)
  })

  test('higher class but the fare paid is already below the entitled-class fare: the fare paid', () => {
    expect(allowedOf(claimOf(7, trainJourney({ travelClass: '1AC', farePaid: 150000, entitledClassFare: 180000 })))).toBe(150000)
  })

  test('higher class with no entitled-class fare entered: 0 and a warning', () => {
    const r = fareLines(claimOf(7, trainJourney({ travelClass: '1AC', farePaid: 300000 })))
    expect(r.lines[0].allowed).toBe(0)
    expect(r.warnings).toHaveLength(1)
    expect(r.warnings[0]).toMatchObject({ code: 'FARE_HIGHER_CLASS', severity: 'warning' })
  })

  test('Level 12: business class air is above entitlement, capped at the entitled fare', () => {
    expect(allowedOf(claimOf(12, airJourney({ travelClass: 'business', farePaid: 2000000, entitledClassFare: 800000 })))).toBe(800000)
  })

  test('Level 14: club class air counts as business, so the actual fare', () => {
    expect(allowedOf(claimOf(14, airJourney({ travelClass: 'club', farePaid: 2000000 })))).toBe(2000000)
  })

  test('Level 7: economy air is the actual fare', () => {
    expect(allowedOf(claimOf(7, airJourney({ farePaid: 500000 })))).toBe(500000)
  })

  test('a class that does not exist on that train type (EC on a regular train) is treated as above entitlement', () => {
    const r = fareLines(claimOf(7, trainJourney({ travelClass: 'EC', trainType: 'regular', farePaid: 300000, entitledClassFare: 180000 })))
    expect(r.lines[0].allowed).toBe(180000)
  })

  test('line id, label and claimed amount', () => {
    const [line] = fareLines(claimOf(7, trainJourney({ id: 'out', farePaid: 90000, travelClass: '3AC' }))).lines
    expect(line).toMatchObject({ id: 'fare:out', category: 'fare', claimed: 90000 })
    expect(line.label).toMatch(/Kochi to Bengaluru/)
  })
})

describe('premium trains (OM para 2 A(ii))', () => {
  test('Level 7 on a Shatabdi: chair car is at AC-II level, so the actual fare', () => {
    expect(allowedOf(claimOf(7, trainJourney({ trainType: 'premium', travelClass: 'CC', farePaid: 120000 })))).toBe(120000)
  })

  test('Level 7 on a Shatabdi: Executive is above entitlement', () => {
    const [line] = fareLines(claimOf(7, trainJourney({ trainType: 'premium', travelClass: 'EC', farePaid: 250000, entitledClassFare: 180000 }))).lines
    expect(line.allowed).toBe(180000)
    expect(line.ruleId).toBe('FARE_HIGHER_CLASS')
  })

  test('Level 12 on a Shatabdi: Executive is entitled, the actual fare', () => {
    expect(allowedOf(claimOf(12, trainJourney({ trainType: 'premium', travelClass: 'EC', farePaid: 250000 })))).toBe(250000)
  })

  test('Level 5 on a premium train: AC-II is above entitlement (chair car or AC-III only)', () => {
    expect(allowedOf(claimOf(5, trainJourney({ trainType: 'premium', travelClass: '2AC', farePaid: 150000, entitledClassFare: 90000 })))).toBe(90000)
  })
})

describe('Level 5 and below flying (office brief)', () => {
  const c2 = level5AirClaim()

  test('spec test 2: flagged, both figures shown, and the lower figure counts until decided', () => {
    const r = fareLines(c2)
    expect(r.flags).toHaveLength(1)
    expect(r.flags[0]).toMatchObject({ id: `${c2.journeys[0].id}:L5_AIR`, lineId: `fare:${c2.journeys[0].id}`, ruleId: 'FARE_L5_AIR', provisional: 'restrict' })
    expect(r.flags[0].options.map((o) => [o.choice, o.amount])).toEqual([['allow', 600000], ['restrict', 250000]])
    expect(r.lines[0].reason).toMatch(/Rs 6,000\.00.*Rs 2,500\.00/)
    expect(r.lines[0].allowed).toBe(250000)
    expect(r.lines[0].claimed).toBe(600000)
    expect(r.flags[0].decided).toBeUndefined()
  })

  test('spec test 2: if the authority restricts it, Rs 2500 is allowed', () => {
    const id = fareLines(c2).flags[0].id
    const r = fareLines({ ...c2, decisions: { [id]: 'restrict' } })
    expect(r.lines[0].allowed).toBe(250000)
    expect(r.flags[0].decided).toBe('restrict')
  })

  test('if the authority allows it, the air fare is allowed', () => {
    const id = fareLines(c2).flags[0].id
    const r = fareLines({ ...c2, decisions: { [id]: 'allow' } })
    expect(r.lines[0].allowed).toBe(600000)
    expect(r.flags[0].decided).toBe('allow')
  })

  test('permission given in advance: the actual fare and no flag', () => {
    const r = fareLines(claimOf(5, airJourney({ farePaid: 600000, airPermission: 'yes', entitledClassFare: 250000 })))
    expect(r.lines[0].allowed).toBe(600000)
    expect(r.lines[0].ruleId).toBe('FARE_L5_AIR')
    expect(r.flags).toEqual([])
  })

  test('without the entitled train fare entered the restricted figure is 0 and a warning asks for it', () => {
    const r = fareLines(claimOf(5, airJourney({ farePaid: 600000, airPermission: 'no' })))
    expect(r.flags[0].options.map((o) => o.amount)).toEqual([600000, 0])
    expect(r.warnings.some((w) => w.code === 'FARE_L5_AIR')).toBe(true)
  })
})

describe('air tickets and booking agents (office brief)', () => {
  test('an agent that is not authorised is flagged, and counts as 0 until decided', () => {
    const c = claimOf(7, airJourney({ bookingAgent: 'MakeMyTrip', farePaid: 500000 }))
    const r = fareLines(c)
    expect(r.flags).toHaveLength(1)
    expect(r.flags[0]).toMatchObject({ id: `${c.journeys[0].id}:AIR_AGENT`, ruleId: 'AIR_AGENT', provisional: 'restrict' })
    expect(r.flags[0].options.map((o) => [o.choice, o.amount])).toEqual([['allow', 500000], ['restrict', 0]])
    expect(r.lines[0].allowed).toBe(0)
    expect(r.lines[0].reason).toMatch(/MakeMyTrip/)
  })

  test('with the decision "allow" the actual fare is paid', () => {
    const c = claimOf(7, airJourney({ bookingAgent: 'MakeMyTrip', farePaid: 500000 }))
    const id = fareLines(c).flags[0].id
    expect(allowedOf({ ...c, decisions: { [id]: 'allow' } })).toBe(500000)
  })

  test('authorised agents match ignoring case and extra words', () => {
    for (const agent of ['irctc air', 'IRCTC', 'balmer lawrie travels', 'Ashok Travels Pvt Ltd']) {
      expect(fareLines(claimOf(7, airJourney({ bookingAgent: agent }))).flags).toEqual([])
    }
  })

  test('a blank agent on an air ticket is flagged too', () => {
    expect(fareLines(claimOf(7, airJourney({ bookingAgent: '' }))).flags).toHaveLength(1)
    expect(fareLines(claimOf(7, airJourney({ bookingAgent: undefined }))).flags).toHaveLength(1)
  })

  test('train and road journeys never raise an agent flag', () => {
    expect(fareLines(claimOf(7, trainJourney({ bookingAgent: 'Anyone' }))).flags).toEqual([])
  })

  test('Level 5 flying and an unlisted agent: two flags on one line, and "restrict" on either wins', () => {
    const c = claimOf(5, airJourney({ farePaid: 600000, airPermission: 'no', entitledClassFare: 250000, bookingAgent: 'MakeMyTrip' }))
    const r = fareLines(c)
    expect(r.flags.map((f) => f.id)).toEqual([`${c.journeys[0].id}:L5_AIR`, `${c.journeys[0].id}:AIR_AGENT`])
    expect(r.lines[0].allowed).toBe(0)
    const l5 = `${c.journeys[0].id}:L5_AIR`
    const agent = `${c.journeys[0].id}:AIR_AGENT`
    expect(allowedOf({ ...c, decisions: { [l5]: 'allow', [agent]: 'allow' } })).toBe(600000)
    expect(allowedOf({ ...c, decisions: { [l5]: 'restrict', [agent]: 'allow' } })).toBe(250000)
    expect(allowedOf({ ...c, decisions: { [l5]: 'allow', [agent]: 'restrict' } })).toBe(0)
  })
})

describe('road journeys', () => {
  test('road fares come from roadFare, with its warnings', () => {
    const r = fareLines(claimOf(7, journey({ mode: 'road', travelClass: 'ownCar', km: 100 })))
    expect(r.lines[0].allowed).toBe(300000)
    expect(r.lines[0].ruleId).toBe('ROAD_MILEAGE')
    expect(r.lines[0].claimed).toBe(300000)
    const bus = fareLines(claimOf(7, journey({ mode: 'road', travelClass: 'bus', farePaid: 90000, railConnected: true })))
    expect(bus.lines[0].allowed).toBe(0)
    expect(bus.warnings[0].code).toBe('ROAD_RAIL_CAP')
  })
})

describe('journeyInputs: which extra questions the form should ask', () => {
  test('Level 5 flying asks if it was allowed in advance, and for the entitled train fare unless allowed', () => {
    expect(journeyInputs(airJourney({ airPermission: 'no' }), 5)).toEqual({ askAirPermission: true, askEntitledFare: true, entitledFareFor: 'l5air' })
    expect(journeyInputs(airJourney({ airPermission: 'yes' }), 5)).toEqual({ askAirPermission: true, askEntitledFare: false, entitledFareFor: null })
    expect(journeyInputs(airJourney(), 5).askAirPermission).toBe(true)
  })

  test('Level 7 flying economy asks nothing extra', () => {
    expect(journeyInputs(airJourney(), 7)).toEqual({ askAirPermission: false, askEntitledFare: false, entitledFareFor: null })
  })

  test('travelling above the entitled class asks for the entitled-class fare', () => {
    expect(journeyInputs(trainJourney({ travelClass: '1AC' }), 7)).toEqual({ askAirPermission: false, askEntitledFare: true, entitledFareFor: 'higher' })
    expect(journeyInputs(airJourney({ travelClass: 'business' }), 12).entitledFareFor).toBe('higher')
    expect(journeyInputs(trainJourney({ travelClass: '2AC' }), 7).askEntitledFare).toBe(false)
    expect(journeyInputs(trainJourney({ travelClass: 'CC', trainType: 'premium' }), 7).askEntitledFare).toBe(false)
    expect(journeyInputs(trainJourney({ travelClass: 'EC', trainType: 'premium' }), 7).askEntitledFare).toBe(true)
  })

  test('a bus between rail-connected places asks for the entitled train fare', () => {
    const bus = journey({ mode: 'road', travelClass: 'bus', railConnected: true })
    expect(journeyInputs(bus, 7)).toEqual({ askAirPermission: false, askEntitledFare: true, entitledFareFor: 'rail' })
    expect(journeyInputs({ ...bus, railConnected: false }, 7).askEntitledFare).toBe(false)
    expect(journeyInputs(journey({ mode: 'road', travelClass: 'ownCar', railConnected: true }), 7).askEntitledFare).toBe(false)
  })

  test('a date before the rates start, or a pay level outside 1-18, never throws (it used to blank the whole form)', () => {
    expect(() => journeyInputs(trainJourney({ departure: '2016-05-01T10:00' }), 7)).not.toThrow()
    expect(() => journeyInputs(airJourney({ departure: '0202-05-01T10:00' }), 5)).not.toThrow()
    for (const level of [0, 19, 7.5, NaN]) {
      expect(journeyInputs(airJourney(), level)).toEqual({ askAirPermission: false, askEntitledFare: false, entitledFareFor: null })
    }
    expect(journeyInputs(trainJourney({ trainType: 'rocket' as never, travelClass: '1AC' }), 7).entitledFareFor).toBe('higher') // treated as a regular train
  })

  test('a journey with no date yet does not throw', () => {
    expect(() => journeyInputs(trainJourney({ departure: '' }), 7)).not.toThrow()
  })
})

describe('Level 5 flight allowed in advance, but not in economy', () => {
  test('business or club class is capped at the economy fare the officer enters', () => {
    const r = fareLines(claimOf(5, airJourney({ travelClass: 'business', farePaid: 1500000, entitledClassFare: 600000, airPermission: 'yes' })))
    expect(r.lines[0].allowed).toBe(600000)
    expect(r.lines[0].ruleId).toBe('FARE_HIGHER_CLASS')
    expect(r.lines[0].reason).toMatch(/allowed in advance.*economy/i)
    expect(r.flags).toEqual([])
    expect(fareLines(claimOf(5, airJourney({ travelClass: 'club', farePaid: 1500000, entitledClassFare: 600000, airPermission: 'yes' }))).lines[0].allowed).toBe(600000)
  })

  test('without the economy fare entered: nothing allowed yet, and a warning asks for it', () => {
    const r = fareLines(claimOf(5, airJourney({ travelClass: 'business', farePaid: 1500000, airPermission: 'yes' })))
    expect(r.lines[0].allowed).toBe(0)
    expect(r.warnings.some((w) => w.code === 'FARE_HIGHER_CLASS')).toBe(true)
  })

  test('economy with permission is still the actual fare', () => {
    expect(fareLines(claimOf(5, airJourney({ travelClass: 'economy', farePaid: 600000, airPermission: 'yes' }))).lines[0].allowed).toBe(600000)
  })

  test('the form asks for the economy fare in that case', () => {
    expect(journeyInputs(airJourney({ travelClass: 'business', airPermission: 'yes' }), 5)).toEqual({ askAirPermission: true, askEntitledFare: true, entitledFareFor: 'higher' })
    expect(journeyInputs(airJourney({ travelClass: 'economy', airPermission: 'yes' }), 5).askEntitledFare).toBe(false)
  })
})

describe('department vehicle: the journey costs the officer nothing, so no TA for it', () => {
  const dept = (o: Partial<Journey> = {}) => journey({ mode: 'road', travelClass: 'deptVehicle', ...o })

  test('allowed is 0 whatever is entered, with its own rule and a reason', () => {
    const [line] = fareLines(claimOf(7, dept({ km: 120, farePaid: 50000 }))).lines
    expect(line).toMatchObject({ allowed: 0, claimed: 50000, ruleId: 'DEPT_VEHICLE' })
    expect(line.reason).toMatch(/department vehicle/i)
    expect(line.label).toMatch(/Department vehicle/)
  })

  test('no warning, no flag, nothing more is asked for', () => {
    const r = fareLines(claimOf(7, dept()))
    expect(r.warnings).toEqual([])
    expect(r.flags).toEqual([])
    expect(journeyInputs(dept(), 7)).toEqual({ askAirPermission: false, askEntitledFare: false, entitledFareFor: null })
  })

  test('still 0 for a local journey within 8 km or beyond it', () => {
    for (const km of [5, 18]) {
      const c = makeClaim({ other: { localJourney: true, localDutyKm: km }, journeys: [dept({ km: 18 })] })
      expect(fareLines(c).lines[0]).toMatchObject({ allowed: 0, ruleId: 'DEPT_VEHICLE' })
    }
  })

  test('a mix: the department vehicle leg is 0 and the other legs are paid as usual', () => {
    const c = makeClaim({ journeys: [dept({ id: 'a' }), trainJourney({ id: 'b', travelClass: '3AC', farePaid: 90000, departure: '2026-02-03T09:00', arrival: '2026-02-03T13:00' })] })
    expect(fareLines(c).lines.map((l) => l.allowed)).toEqual([0, 90000])
  })
})
