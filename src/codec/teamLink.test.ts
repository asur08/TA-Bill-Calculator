import LZString from 'lz-string'
import { describe, expect, test } from 'vitest'
import { leaderClaim } from '../rules/fixtures'
import { teamTripOf, type TeamTrip } from '../rules'
import { decodeBill, encodeBill, snapshotOf } from './codec'
import { LINK_MAX, readTeam, teamFileName, teamShare } from './teamLink'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'

const PAGE = 'https://asur08.github.io/TA-Bill-Calculator/#/officer'
const trip = (): TeamTrip => teamTripOf(leaderClaim())
const dataOf = (link: string) => link.slice(link.indexOf('#/join/') + '#/join/'.length)

describe('sharing a team trip', () => {
  test('a link to the same page with #/join/ and the trip, which reads back exactly', () => {
    const s = teamShare(trip(), PAGE)
    expect(s.kind).toBe('link')
    if (s.kind !== 'link') return
    expect(s.link.startsWith('https://asur08.github.io/TA-Bill-Calculator/#/join/')).toBe(true)
    expect(s.link.length).toBeLessThanOrEqual(LINK_MAX)
    expect(readTeam(s.link)).toEqual({ ok: true, trip: trip() })
    expect(readTeam('#/join/' + dataOf(s.link))).toEqual({ ok: true, trip: trip() })
  })

  test('your test 3 on the raw link: nothing personal in it, before or after unpacking', () => {
    const s = teamShare(trip(), PAGE)
    if (s.kind !== 'link') throw new Error('expected a link')
    const unpacked = LZString.decompressFromEncodedURIComponent(dataOf(s.link))!
    for (const text of [s.link, unpacked]) {
      for (const value of ['Asha', 'Menon', 'Superintendent', 'EMP-55501', '6170000', '812300', '455500', '1366500', 'PNR-ZX81Q', 'PNR-TR77', 'economy', '2AC', 'IRCTC', '2500000', 'DL-1C-9911']) {
        expect(text).not.toContain(value)
      }
    }
  })

  test('a trip too big for a link becomes a team file (TTM1:), which reads back exactly', () => {
    const big = trip()
    big.hotels = Array.from({ length: 60 }, (_, i) => ({ ...big.hotels[0], id: `h${i}`, hotelName: `Hotel number ${i} with a long name ${'x'.repeat(i)}` }))
    const s = teamShare(big, PAGE)
    expect(s.kind).toBe('file')
    if (s.kind !== 'file') return
    expect(s.text.startsWith('TTM1:')).toBe(true)
    expect(s.fileName).toBe(teamFileName(big))
    expect(readTeam(s.text)).toEqual({ ok: true, trip: big })
  })

  test('file name: the team ID and revision', () => {
    expect(teamFileName(trip())).toMatch(/^Team-T-ABCD-EFGH-rev\d+\.tabteam$/)
  })
})

describe('reading a team link or file from outside', () => {
  const pack = (o: unknown) => '#/join/' + LZString.compressToEncodedURIComponent(JSON.stringify(o))

  test('damaged or empty text is refused', () => {
    for (const bad of ['', '#/join/', '#/join/%%%', 'TTM1:', 'TTM1:not-compressed', 'hello', 'TAB1:abc']) {
      expect(readTeam(bad).ok).toBe(false)
    }
  })

  test('a trip with a wrong value is refused', () => {
    const t = trip()
    for (const bad of [
      { ...t, v: 2 }, { ...t, size: 7 }, { ...t, size: 1 }, { ...t, id: 5 },
      { ...t, journeys: [{ ...t.journeys[0], mode: 'ship' }] },
      { ...t, hotels: [{ ...t.hotels[0], seats: [1, 9] }] },
      { ...t, hotels: [{ ...t.hotels[0], amountPaid: -5 }] },
      { ...t, hotels: [{ ...t.hotels[0], seats: [] }] },
    ]) expect(readTeam(pack(bad)).ok).toBe(false)
  })

  test('extra fields slipped into a link are dropped, never kept', () => {
    const t = trip()
    const tampered = { ...t, officer: { name: 'X' }, journeys: [{ ...t.journeys[0], farePaid: 99, basicPay: 1 }, t.journeys[1]], hotels: [{ ...t.hotels[0], billAttached: true }, t.hotels[1]] }
    expect(readTeam(pack(tampered))).toEqual({ ok: true, trip: t })
  })

  test('very long text is refused before it is unpacked', () => {
    expect(readTeam('TTM1:' + 'A'.repeat(300_000))).toEqual({ ok: false, reason: 'tooLong' })
  })
})

describe('a team claim in a bill file', () => {
  test('the team ID, seat and shared trip survive the round trip', () => {
    const c = leaderClaim()
    const back = decodeBill(encodeBill({ v: 1, claim: c, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) }))
    expect(back.ok && back.payload.claim).toEqual(c)
  })
  test('a damaged team part is refused', () => {
    const c = leaderClaim()
    const bad = { ...c, team: { ...c.team!, base: { ...c.team!.base, hotels: [{ id: 'h2' }] } } }
    expect(decodeBill(encodeBill({ v: 1, claim: bad as never, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) })).ok).toBe(false)
  })
})
