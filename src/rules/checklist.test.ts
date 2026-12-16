import { describe, expect, test } from 'vitest'
import { documentChecklist } from './checklist'
import { fareLines } from './fares'
import { hotelLines } from './hotel'
import { taxiLines } from './taxi'
import { airJourney, journey, level5AirClaim, makeClaim, test1Claim, trainJourney } from './fixtures'
import { DEFAULT_SETTINGS } from './settings'
import type { Claim } from './types'

function listFor(c: Claim): string[] {
  const fares = fareLines(c)
  const lines = [...fares.lines, ...hotelLines(c, DEFAULT_SETTINGS), ...taxiLines(c)]
  return documentChecklist(c, lines, fares.flags).map((i) => i.text.toLowerCase())
}
const some = (list: string[], part: string) => list.some((t) => t.includes(part))

describe('documents to attach', () => {
  test('a department vehicle journey has no ticket to attach', () => {
    const c = makeClaim({ journeys: [journey({ id: 'd', mode: 'road', travelClass: 'deptVehicle', from: 'Kochi', to: 'Aluva' })] })
    expect(some(listFor(c), 'ticket for kochi to aluva')).toBe(false)
    expect(some(listFor(makeClaim({ journeys: [journey({ from: 'Kochi', to: 'Aluva' })] })), 'ticket for kochi to aluva')).toBe(true)
  })

  test('spec test 1 (Level 7, no hotel bill): tickets, hotel self-certificate, taxi self-certificate', () => {
    const list = listFor(test1Claim())
    expect(some(list, 'hotel self-certificate')).toBe(true)
    expect(some(list, 'taxi self-certificate')).toBe(true)
    expect(some(list, 'hotel bill')).toBe(false)
    expect(some(list, 'taxi receipts')).toBe(false)
    expect(list.filter((t) => t.includes('ticket'))).toHaveLength(2)
    expect(some(list, 'pnr1111111')).toBe(true)
  })

  test('Level 10 with a hotel bill: hotel bill and taxi receipts', () => {
    const c = makeClaim({
      officer: { payLevel: 10 },
      hotelStays: [{ id: 'h', checkIn: '2026-01-18', checkOut: '2026-01-20', amountPaid: 500000, hotelName: 'Hotel Test', city: 'Bengaluru', billAttached: true }],
      localTaxi: [{ id: 't', date: '2026-01-18', amount: 30000, vehicleNo: 'KA01' }],
      journeys: [trainJourney()],
    })
    const list = listFor(c)
    expect(some(list, 'hotel bill')).toBe(true)
    expect(some(list, 'taxi receipts')).toBe(true)
    expect(some(list, 'self-certificate')).toBe(false)
  })

  test('hotel GST claimed: the bill must show the GST', () => {
    const c = makeClaim({ officer: { payLevel: 10 }, hotelStays: [{ id: 'h', checkIn: '2026-01-18', checkOut: '2026-01-19', amountPaid: 100000, gstPaid: 12000, hotelName: 'H', city: 'Bengaluru', billAttached: true }] })
    expect(some(listFor(c), 'gst')).toBe(true)
  })

  test('air journey: ticket and boarding pass', () => {
    const list = listFor(makeClaim({ journeys: [airJourney()] }))
    expect(some(list, 'boarding pass')).toBe(true)
  })

  test('higher class than entitled: screenshot of the entitled-class fare', () => {
    const c = makeClaim({ journeys: [trainJourney({ travelClass: '1AC', farePaid: 300000, entitledClassFare: 180000 })] })
    expect(some(listFor(c), 'screenshot')).toBe(true)
  })

  test('Level 5 flying: screenshot of the entitled train fare; with permission, a copy of the permission', () => {
    const noPermission = listFor(level5AirClaim())
    expect(some(noPermission, 'screenshot')).toBe(true)
    const withPermission = listFor({ ...level5AirClaim(), journeys: [{ ...level5AirClaim().journeys[0], airPermission: 'yes' }] })
    expect(some(withPermission, 'permission')).toBe(true)
  })

  test('a flagged item asks for the sanctioning authority\'s decision', () => {
    expect(some(listFor(level5AirClaim()), 'sanctioning authority')).toBe(true)
  })

  test('a bus between rail-connected places: screenshot of the entitled-class train fare', () => {
    const c = makeClaim({ journeys: [journey({ mode: 'road', travelClass: 'bus', farePaid: 90000, railConnected: true, entitledClassFare: 70000 })] })
    expect(some(listFor(c), 'train fare')).toBe(true)
  })

  test('advance and leave need their sanction copies', () => {
    const c = { ...test1Claim(), other: { ...test1Claim().other, advance: 300000, leaveCombined: true } }
    const list = listFor(c)
    expect(some(list, 'advance')).toBe(true)
    expect(some(list, 'leave')).toBe(true)
    expect(some(listFor(test1Claim()), 'advance')).toBe(false)
  })

  test('items have unique ids', () => {
    const c = test1Claim()
    const ids = documentChecklist(c, [], []).map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
