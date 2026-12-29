/**
 * A team's bills side by side: every journey and room of the trip in a row, one column per officer, with the cells
 * that are not as in the team trip marked. Also the checks that need the whole team: one officer number on two
 * bills, different team tickets for one journey, and hotel bills claimed beyond the room.
 */
import {
  calculateClaim, DEFAULT_SETTINGS, formatDate, formatDateTime, formatRupees, hotelName, teamHotelOf, teamJourneyOf,
  type Claim, type Settings, type TeamHotel, type TeamJourney, type TeamTrip,
} from '../rules'
import { roomIssues } from './roomChecks'

export interface TeamBill { claimId: string; claim: Claim; allowed?: number }
export interface Cell { text: string; differs: boolean }
export interface CompareRow { label: string; cells: (Cell | null)[] }
export interface TeamGroup {
  teamId: string
  size: number
  members: { claimId: string; seat: number; name: string; allowed: number }[]
  rows: CompareRow[]
  warnings: string[]
}

const journeyText = (j: TeamJourney) => `${formatDateTime(j.departure)} to ${formatDateTime(j.arrival)}${j.reportingTime ? ` (reporting ${formatDateTime(j.reportingTime)})` : ''}`
const hotelText = (h: TeamHotel) =>
  `${formatDate(h.checkIn)} to ${formatDate(h.checkOut)}, ${formatRupees(h.amountPaid + (h.gstPaid ?? 0))}${h.adultsOnBill ? `, ${h.adultsOnBill} adults` : ''}, officers ${h.seats.join(', ')}`
const roomLabel = (h: { hotelName: string; city: string; billNo?: string }) => `${h.hotelName}, ${h.city}${h.billNo ? `, bill ${h.billNo}` : ''}`

export function teamCompare(bills: TeamBill[], settings: Settings = DEFAULT_SETTINGS): TeamGroup[] {
  const byTeam = new Map<string, TeamBill[]>()
  for (const b of bills) {
    const id = b.claim.team?.id
    if (id) byTeam.set(id, [...(byTeam.get(id) ?? []), b])
  }

  return [...byTeam.entries()].map(([teamId, list]) => {
    const team = list.sort((a, b) => a.claim.team!.seat - b.claim.team!.seat || a.claimId.localeCompare(b.claimId))
    // The trip to compare against: the latest one shared among these bills.
    const ref: TeamTrip = team.map((b) => b.claim.team!.base).reduce((a, b) => (b.revision > a.revision ? b : a))
    const rows: CompareRow[] = []

    const journeyIds = [...new Set([...ref.journeys.map((j) => j.id), ...team.flatMap((b) => b.claim.journeys.map((j) => j.id))])]
    for (const id of journeyIds) {
      const base = ref.journeys.find((j) => j.id === id)
      const first = base ?? team.flatMap((b) => b.claim.journeys).find((j) => j.id === id)!
      rows.push({
        label: `${first.from} to ${first.to}`,
        cells: team.map((b) => {
          const j = b.claim.journeys.find((x) => x.id === id)
          if (!j) return { text: 'not claimed', differs: !!base }
          const text = journeyText(teamJourneyOf(j))
          return { text, differs: !base || text !== journeyText(base) || j.from !== base.from || j.to !== base.to }
        }),
      })
    }

    const hotelIds = [...new Set([...ref.hotels.map((h) => h.id), ...team.flatMap((b) => b.claim.hotelStays.map((h) => h.id))])]
    for (const id of hotelIds) {
      const base = ref.hotels.find((h) => h.id === id)
      const first = base ?? team.flatMap((b) => b.claim.hotelStays).find((h) => h.id === id)!
      rows.push({
        label: roomLabel(first),
        cells: team.map((b) => {
          const seat = b.claim.team!.seat
          const h = b.claim.hotelStays.find((x) => x.id === id)
          if (!h) return base && base.seats.includes(seat) ? { text: 'not claimed', differs: true } : null
          const text = hotelText(teamHotelOf(h, seat))
          return { text, differs: !base || text !== hotelText(base) || roomLabel(h) !== roomLabel(base) }
        }),
      })
    }

    const warnings: string[] = []
    const seats = new Map<number, string[]>()
    for (const b of team) seats.set(b.claim.team!.seat, [...(seats.get(b.claim.team!.seat) ?? []), b.claimId])
    for (const [seat, ids] of seats) if (ids.length > 1) warnings.push(`Officer ${seat} is on two bills: ${ids.join(', ')}`)
    const sizes = new Set(team.map((b) => b.claim.team!.size))
    if (sizes.size > 1) warnings.push(`The bills give different team sizes: ${[...sizes].join(', ')}`)

    for (const id of journeyIds) {
      const tickets = team.flatMap((b) => b.claim.journeys.filter((j) => j.id === id && j.groupTicket).map((j) => ({ j, g: j.groupTicket! })))
      const texts = [...new Set(tickets.map(({ j, g }) => `${j.ticketNo.trim() || 'no PNR'}: ${formatRupees(g.total)} for ${g.officers} officers`))]
      if (texts.length > 1) warnings.push(`${tickets[0].j.from} to ${tickets[0].j.to}: the members entered different team tickets (${texts.join('; ')})`)
    }

    for (const r of roomIssues(team.map((b) => ({ claimId: b.claimId, employeeId: b.claim.officer.employeeId, officerName: b.claim.officer.name, claim: b.claim })))) {
      warnings.push(r.message)
    }
    for (const b of team) {
      for (const h of b.claim.hotelStays) {
        if (h.seats && h.seats.length > 0 && !h.seats.includes(b.claim.team!.seat)) warnings.push(`${b.claimId} claims ${hotelName(h)} without being in the room`)
      }
    }

    return {
      teamId, size: Math.max(...sizes),
      members: team.map((b) => ({
        claimId: b.claimId, seat: b.claim.team!.seat, name: b.claim.officer.name,
        allowed: b.allowed ?? calculateClaim(b.claim, settings).totalAllowed,
      })),
      rows, warnings,
    }
  })
}
