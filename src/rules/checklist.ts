/** Documents the officer must attach, worked out from the claim and its result. */
import { formatDate } from './datetime'
import { formatRupees } from './money'
import { getEntitlement, SELF_CERTIFY_MAX_LEVEL } from './rates'
import { ruleLabel } from './ruleRefs'
import type { ChecklistItem, Claim, Flag, LineResult } from './types'

export function documentChecklist(claim: Claim, lines: LineResult[], flags: Flag[]): ChecklistItem[] {
  const items: ChecklistItem[] = []
  const add = (id: string, text: string) => items.push({ id, text })
  const level = claim.officer.payLevel
  const lineOf = (id: string) => lines.find((l) => l.id === id)

  for (const j of claim.journeys) {
    const trip = `${j.from} to ${j.to}, ${formatDate(j.departure.slice(0, 10))}`
    if (j.travelClass === 'deptVehicle') continue // no ticket for a department vehicle
    add(`ticket:${j.id}`, `Ticket for ${trip} (${j.ticketNo.trim() ? `PNR or ticket no. ${j.ticketNo.trim()}` : 'PNR or ticket number not entered'})`)
    if (j.mode === 'air') add(`boarding:${j.id}`, `Boarding pass for ${trip}`)

    const higher = lineOf(`fare:${j.id}`)?.ruleId === 'FARE_HIGHER_CLASS'
    const l5Air = j.mode === 'air' && getEntitlement(level, j.departure.slice(0, 10)).airMax === null
    const busCap = j.mode === 'road' && !!j.railConnected && (j.travelClass === 'bus' || j.travelClass === 'acBus')
    if (higher) add(`screenshot:${j.id}`, `Screenshot of the entitled-class fare from the ${j.mode === 'air' ? 'airline or booking' : 'railway'} website for ${trip}`)
    if (l5Air && j.airPermission === 'yes') add(`permission:${j.id}`, `Copy of the competent authority's permission for the flight, ${trip}`)
    if (l5Air && j.airPermission !== 'yes') add(`screenshot:${j.id}`, `Screenshot of the entitled train fare (First Class, AC-III or Chair Car) from the railway website for ${trip}`)
    if (busCap) add(`screenshot:${j.id}`, `Screenshot of the entitled-class train fare from the railway website for the bus journey ${trip}`)
  }

  for (const s of claim.hotelStays) {
    const stay = `${s.hotelName}, ${s.city}, ${formatDate(s.checkIn)} to ${formatDate(s.checkOut)}`
    if (s.billAttached || level > SELF_CERTIFY_MAX_LEVEL) {
      add(`hotel:${s.id}`, `Hotel bill for ${stay}${s.gstPaid ? ' (showing the GST charged)' : ''}`)
    } else {
      add(`hotel:${s.id}`, `Hotel self-certificate (period of stay and name of the hotel) for ${stay}`)
    }
  }

  if (claim.localTaxi.length > 0) {
    if (level <= SELF_CERTIFY_MAX_LEVEL) add('taxi', 'Taxi self-certificate giving the period of travel and vehicle number (OM para 2 E(iii))')
    else add('taxi', 'Taxi receipts showing the vehicle number, for each day claimed')
  }

  if (claim.other.advance > 0) add('advance', `Copy of the sanction for the advance of ${formatRupees(claim.other.advance)}`)
  if (claim.other.leaveCombined) add('leave', 'Leave sanction for the leave combined with the tour')

  for (const f of flags) {
    if (!f.decided) add(`flag:${f.id}`, `Decision of the sanctioning authority on: ${ruleLabel(f.ruleId)}`)
  }
  return items
}
