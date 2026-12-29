/** Checks a claim is complete and sensible before the engine runs. Field paths match the form, e.g. journeys.0.arrival. */
import { daysBetween, formatDate, isLocalDate, isLocalDateTime, toMinutes } from './datetime'
import { EARLIEST_RATE_DATE } from './rates'
import { MAX_ADULTS_ON_BILL, MAX_SHARING } from './share'
import { MAX_TEAM, MIN_TEAM } from './team'
import { AIR_CLASSES, ROAD_KINDS, TRAIN_CLASSES, type Claim, type ValidationError } from './types'

const blank = (s: string | undefined) => !s || s.trim() === ''
/** Hard limits that keep the engine working on a sensible number of days, however a date was typed or edited. */
const MAX_JOURNEY_DAYS = 31
const MAX_SPAN_DAYS = 366
const MAX_HOTEL_NIGHTS = 120
const MAX_REPORTING_HOURS = 12

const isMoney = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0

export function validateClaim(claim: Claim): ValidationError[] {
  const errors: ValidationError[] = []
  const err = (field: string, message: string) => errors.push({ field, message })
  const money = (field: string, n: unknown, what: string) => {
    if (!isMoney(n)) err(field, `${what} must be an amount of zero or more`)
  }
  const unique = (list: { id: string }[], path: string) => {
    const seen = new Set<string>()
    list.forEach((x, i) => {
      if (seen.has(x.id)) err(`${path}.${i}.id`, 'This item appears twice in the claim')
      seen.add(x.id)
    })
  }

  const o = claim.officer
  if (blank(o.name)) err('officer.name', 'Enter the officer\'s name')
  if (blank(o.designation)) err('officer.designation', 'Enter the designation')
  if (blank(o.headquarters)) err('officer.headquarters', 'Enter the headquarters')
  if (!Number.isInteger(o.payLevel) || o.payLevel < 1 || o.payLevel > 18) err('officer.payLevel', 'Pay level must be a whole number from 1 to 18')
  money('officer.basicPay', o.basicPay, 'Basic pay')
  if (!isLocalDate(claim.submittedOn)) err('submittedOn', 'Enter the date the claim is submitted')

  if (claim.journeys.length === 0) err('journeys', 'Add at least one journey')
  unique(claim.journeys, 'journeys')
  let tooLong = false
  claim.journeys.forEach((j, i) => {
    const at = (f: string) => `journeys.${i}.${f}`
    if (blank(j.from)) err(at('from'), 'Enter where the journey starts')
    if (blank(j.to)) err(at('to'), 'Enter where the journey ends')
    const depOk = isLocalDateTime(j.departure)
    const arrOk = isLocalDateTime(j.arrival)
    if (!depOk) err(at('departure'), 'Enter the scheduled departure date and time')
    if (!arrOk) err(at('arrival'), 'Enter the scheduled arrival date and time')
    if (depOk && j.departure.slice(0, 10) < EARLIEST_RATE_DATE) {
      err(at('departure'), `These rules apply to journeys from ${formatDate(EARLIEST_RATE_DATE)}`)
    }
    if (depOk && arrOk && toMinutes(j.arrival) <= toMinutes(j.departure)) {
      err(at('arrival'), 'Arrival must be after departure')
    } else if (depOk && arrOk && toMinutes(j.arrival) - toMinutes(j.departure) > MAX_JOURNEY_DAYS * 1440) {
      err(at('arrival'), `A single journey cannot last more than ${MAX_JOURNEY_DAYS} days. Check the arrival date`)
      tooLong = true
    }
    if (j.reportingTime !== undefined && j.reportingTime !== '') {
      if (!isLocalDateTime(j.reportingTime)) err(at('reportingTime'), 'Enter the reporting date and time from the ticket')
      else if (depOk && toMinutes(j.reportingTime) > toMinutes(j.departure)) err(at('reportingTime'), 'Reporting time must be before take-off')
      else if (depOk && toMinutes(j.departure) - toMinutes(j.reportingTime) > MAX_REPORTING_HOURS * 60) {
        err(at('reportingTime'), `Reporting time should be within ${MAX_REPORTING_HOURS} hours before take-off. Check the date`)
      }
    }
    if (j.mode === 'road' && j.local && !(typeof j.localKm === 'number' && Number.isFinite(j.localKm) && j.localKm > 0)) {
      err(at('localKm'), 'Enter the distance from the office to the duty place in km')
    }
    if (j.trainType !== undefined && j.trainType !== 'regular' && j.trainType !== 'premium') err(at('trainType'), 'Choose a regular or premium train')
    if (j.airPermission !== undefined && j.airPermission !== 'yes' && j.airPermission !== 'no') err(at('airPermission'), 'Answer yes or no')
    const classes: string[] = j.mode === 'air' ? AIR_CLASSES : j.mode === 'train' ? TRAIN_CLASSES : j.mode === 'road' ? ROAD_KINDS : []
    if (!classes.includes(j.travelClass)) err(at('travelClass'), 'Choose a class that suits the mode of travel')
    else if (j.travelClass === 'EC' && j.trainType !== 'premium') err(at('travelClass'), 'Executive class is only on Premium, Shatabdi, Rajdhani and similar trains')
    money(at('farePaid'), j.farePaid, 'Fare paid')
    if (j.groupTicket) {
      money(at('groupTicket.total'), j.groupTicket.total, 'Total of the team ticket')
      const n = j.groupTicket.officers
      if (!Number.isInteger(n) || n < 2 || n > MAX_SHARING) err(at('groupTicket.officers'), `Officers on the ticket: a whole number from 2 to ${MAX_SHARING}`)
    }
    if (j.entitledClassFare !== undefined) money(at('entitledClassFare'), j.entitledClassFare, 'Entitled-class fare')
    if (j.notifiedRatePerKm !== undefined) money(at('notifiedRatePerKm'), j.notifiedRatePerKm, 'Rate per km')
    if (j.km !== undefined && !(typeof j.km === 'number' && Number.isFinite(j.km) && j.km >= 0)) err(at('km'), 'Km must be zero or more')
  })

  const valid = claim.journeys.filter((j) => isLocalDateTime(j.departure) && isLocalDateTime(j.arrival))
  if (!tooLong && valid.length > 1) {
    const first = valid.map((j) => j.departure).sort()[0]
    const last = valid.map((j) => j.arrival).sort().at(-1)!
    if (daysBetween(first.slice(0, 10), last.slice(0, 10)) > MAX_SPAN_DAYS) err('journeys', 'The journeys span more than a year. Check the dates')
  }

  if (claim.team) {
    const t = claim.team
    if (!Number.isInteger(t.size) || t.size < MIN_TEAM || t.size > MAX_TEAM) err('team.size', `A team has ${MIN_TEAM} to ${MAX_TEAM} officers`)
    else if (!Number.isInteger(t.seat) || t.seat < 1 || t.seat > t.size) err('team.seat', `Pick your seat, 1 to ${t.size}`)
  }
  unique(claim.hotelStays, 'hotelStays')
  claim.hotelStays.forEach((s, i) => {
    const at = (f: string) => `hotelStays.${i}.${f}`
    const inOk = isLocalDate(s.checkIn)
    const outOk = isLocalDate(s.checkOut)
    if (!inOk) err(at('checkIn'), 'Enter the check-in date')
    else if (s.checkIn < EARLIEST_RATE_DATE) err(at('checkIn'), `These rules apply to stays from ${formatDate(EARLIEST_RATE_DATE)}`)
    if (!outOk) err(at('checkOut'), 'Enter the check-out date')
    else if (inOk && s.checkOut <= s.checkIn) err(at('checkOut'), 'Check-out must be after check-in')
    else if (inOk && daysBetween(s.checkIn, s.checkOut) > MAX_HOTEL_NIGHTS) err(at('checkOut'), `A hotel stay cannot be more than ${MAX_HOTEL_NIGHTS} nights. Check the dates`)
    if (blank(s.hotelName)) err(at('hotelName'), 'Enter the hotel name')
    if (blank(s.city)) err(at('city'), 'Enter the city')
    money(at('amountPaid'), s.amountPaid, 'Hotel amount')
    if (s.gstPaid !== undefined) money(at('gstPaid'), s.gstPaid, 'GST')
    const whole = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi
    if (s.roomOfficers !== undefined && !whole(s.roomOfficers, 1, MAX_SHARING)) err(at('roomOfficers'), `Officers in the room: a whole number from 1 to ${MAX_SHARING}`)
    if (s.adultsOnBill !== undefined && !whole(s.adultsOnBill, 1, MAX_ADULTS_ON_BILL)) err(at('adultsOnBill'), `Adults on the bill: a whole number from 1 to ${MAX_ADULTS_ON_BILL}`)
    if (s.seats !== undefined) {
      const size = claim.team?.size ?? MAX_SHARING
      if (s.seats.some((n) => !whole(n, 1, size)) || new Set(s.seats).size !== s.seats.length) err(at('seats'), 'Pick each officer in the room once')
      else if (claim.team && !s.seats.includes(claim.team.seat)) err(at('seats'), 'You must be one of the officers in your own room')
    }
  })

  unique(claim.localTaxi, 'localTaxi')
  claim.localTaxi.forEach((t, i) => {
    const at = (f: string) => `localTaxi.${i}.${f}`
    if (!isLocalDate(t.date)) err(at('date'), 'Enter the date of the taxi')
    else if (t.date < EARLIEST_RATE_DATE) err(at('date'), `These rules apply to journeys from ${formatDate(EARLIEST_RATE_DATE)}`)
    money(at('amount'), t.amount, 'Taxi amount')
    if (t.km !== undefined && !(typeof t.km === 'number' && Number.isFinite(t.km) && t.km >= 0)) err(at('km'), 'Km must be zero or more')
  })

  money('other.advance', claim.other.advance, 'Advance')

  return errors
}
