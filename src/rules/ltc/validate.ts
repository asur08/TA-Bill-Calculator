/** Is the LTC claim complete enough to work out? Each problem names its box. */
import { isLocalDate, isLocalDateTime } from '../datetime'
import type { ValidationError } from '../types'
import { classFitsMode, needsEntitledFare } from './fares'
import type { LtcClaim } from './types'

const blank = (s: string) => s.trim() === ''
const wholeIn = (n: number, lo: number, hi: number) => Number.isInteger(n) && n >= lo && n <= hi

export function validateLtc(c: LtcClaim): ValidationError[] {
  const errors: ValidationError[] = []
  const err = (field: string, message: string) => errors.push({ field, message })
  const o = c.officer

  if (blank(o.name)) err('officer.name', "Enter the officer's name")
  if (blank(o.designation)) err('officer.designation', 'Enter the designation')
  if (blank(o.headquarters)) err('officer.headquarters', 'Enter the headquarters')
  if (!wholeIn(o.payLevel, 1, 18)) err('officer.payLevel', 'Pay level must be a whole number from 1 to 18')
  if (!Number.isInteger(o.basicPay) || o.basicPay <= 0) err('officer.basicPay', 'Enter the basic pay')

  if (c.ltcType !== 'allIndia' && blank(c.homeTown)) err('homeTown', 'Enter your declared home town')
  if (c.ltcType !== 'homeTown' && blank(c.destination)) err('destination', 'Enter the place visited')
  if (!isLocalDate(c.leave.from) || !isLocalDate(c.leave.to) || c.leave.from > c.leave.to) err('leave', 'Enter the leave dates (from and to)')
  if (c.joinedOn !== '' && !isLocalDate(c.joinedOn)) err('joinedOn', 'Enter the date of joining, or leave it blank')
  if (!isLocalDate(c.submittedOn)) err('submittedOn', 'Enter the date of submitting the claim')

  if (c.members.length === 0) err('members', 'Add who travelled')
  c.members.forEach((m, i) => {
    if (blank(m.name)) err(`members.${i}.name`, 'Enter the name')
    if (!wholeIn(m.age, 0, 120)) err(`members.${i}.age`, 'Enter the age')
  })
  if (c.members.filter((m) => m.relation === 'self').length > 1) err('members', 'Self can be added once')
  if (c.members.filter((m) => m.relation === 'spouse').length > 1) err('members', 'Spouse can be added once')

  const ids = new Set(c.members.map((m) => m.id))
  if (c.journeys.length === 0) err('journeys', 'Add the journeys')
  c.journeys.forEach((j, i) => {
    const f = (k: string) => `journeys.${i}.${k}`
    if (blank(j.from)) err(f('from'), 'Enter where the journey started')
    if (blank(j.to)) err(f('to'), 'Enter where it ended')
    if (!isLocalDateTime(j.departure)) err(f('departure'), 'Enter the date and time of departure')
    if (j.memberIds.length === 0) err(f('memberIds'), 'Tick who travelled on this ticket')
    else if (j.memberIds.some((id) => !ids.has(id))) err(f('memberIds'), 'Someone on this ticket is not in the family list')
    if (j.travelClass === '' || !classFitsMode(j)) err(f('travelClass'), 'Choose the class')
    if (!Number.isInteger(j.fare) || j.fare <= 0) err(f('fare'), 'Enter the fare paid')
    if (needsEntitledFare(j, o.payLevel, c.ltcType) && !((j.entitledClassFare ?? 0) > 0)) {
      err(f('entitledClassFare'), 'Enter the fare of your entitled class for the same journey')
    }
  })

  if (!wholeIn(c.earlier.encashedDays, 0, 60)) err('earlier.encashedDays', 'Enter leave encashed earlier (0 to 60 days)')
  if (!wholeIn(c.earlier.homeTown, 0, 4) || !wholeIn(c.earlier.allIndia, 0, 4)) err('earlier', 'Enter how many LTCs you already used in this block')
  if (!Number.isInteger(c.advance) || c.advance < 0) err('advance', 'Enter the advance, or 0')
  else if (c.advance > 0 && !isLocalDate(c.advanceDrawnOn)) err('advanceDrawnOn', 'Enter the date the advance was drawn')
  return errors
}
