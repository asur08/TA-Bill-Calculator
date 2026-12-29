/** Hotel: the amount paid, up to the daily limit, night by night (OM para 2 E(i), E(ii)). */
import { addDays, daysBetween, formatDate, type LocalDate } from './datetime'
import { formatRupees, scale } from './money'
import { getDailyRates, LOCAL_JOURNEY, RATE_SCHEDULES, SELF_CERTIFY_MAX_LEVEL, X_CLASS_HOTEL, type RateSchedule } from './rates'
import { isXClassCity, type Settings } from './settings'
import { officersInRoom, splitShare } from './share'
import { awayOn } from './tour'
import type { Claim, HotelStay, LineResult } from './types'

function nightsOf(stay: HotelStay): LocalDate[] {
  const n = Math.max(0, daysBetween(stay.checkIn, stay.checkOut))
  return Array.from({ length: n }, (_, i) => addDays(stay.checkIn, i))
}

export function hotelLines(
  claim: Claim,
  settings: Settings,
  schedules: RateSchedule[] = RATE_SCHEDULES,
): LineResult[] {
  const level = claim.officer.payLevel
  const awayAt = awayOn(claim)
  /** A night is a local one when the officer is away that day only on local journeys: no hotel is due (SR 71 note 3). */
  const localNight = (night: LocalDate) => {
    const a = awayAt(night)
    return a !== null && a.tour === 0 && a.local + a.local8 > 0
  }

  return claim.hotelStays.map((stay) => {
    // In a shared room the officer claims an equal share of the bill; the share then meets the officer's own limit.
    const sharing = officersInRoom(stay)
    const paid = splitShare(stay.amountPaid, sharing)
    const gst = splitShare(stay.gstPaid ?? 0, sharing)
    const shareText = sharing > 1
      ? `your share, 1/${sharing} of ${formatRupees(stay.amountPaid)} = ${formatRupees(paid)}${gst > 0 ? ` (GST ${formatRupees(gst)})` : ''}; `
      : ''
    const base = {
      id: `hotel:${stay.id}`,
      category: 'hotel' as const,
      date: stay.checkIn,
      label: `Hotel ${stay.hotelName}, ${stay.city} (${formatDate(stay.checkIn)} to ${formatDate(stay.checkOut)})`,
      claimed: paid + gst,
    }

    const stayNights = nightsOf(stay)
    if (stayNights.length > 0 && stayNights.every(localNight)) {
      const within = stayNights.every((n) => (awayAt(n)?.local ?? 0) === 0)
      return {
        ...base, allowed: 0, ruleId: within ? 'LOCAL_WITHIN_8KM' : 'LOCAL_JOURNEY',
        reason: within
          ? `Local journey to a duty place not beyond ${LOCAL_JOURNEY.minKm} km from the office: no daily allowance, so no hotel (${formatRupees(base.claimed)} claimed)`
          : `Local journey (inside the city of the office): hotel is not paid (${formatRupees(base.claimed)} claimed)`,
      } satisfies LineResult
    }

    // The night's limit: the normal limit, or the X-class ceiling when that is higher.
    const xClassApplies =
      settings.xClass.enabled && level <= X_CLASS_HOTEL.maxLevel && stay.billAttached && isXClassCity(stay.city, settings)
    let usedX = false
    const limits = stayNights.map((night) => {
      if (localNight(night)) return 0 // a night on a local journey inside a longer claim: no hotel for it
      const rates = getDailyRates(level, night, schedules)
      if (!xClassApplies) return rates.hotel
      const x = settings.xClass.applyMultiplier ? scale(X_CLASS_HOTEL.baseLimit, rates.multiplier) : X_CLASS_HOTEL.baseLimit
      if (x > rates.hotel) { usedX = true; return x }
      return rates.hotel
    })
    const limitTotal = limits.reduce((a, b) => a + b, 0)
    const n = limits.length
    const limitText =
      n === 0
        ? 'No nights (check-out is not after check-in)'
        : new Set(limits).size === 1
          ? `${n} night${n > 1 ? 's' : ''} × ${usedX ? 'X-class city limit' : 'limit'} ${formatRupees(limits[0])} = ${formatRupees(limitTotal)}`
          : `${n} nights, limits ${limits.map(formatRupees).join(' + ')} = ${formatRupees(limitTotal)}`

    if (level > SELF_CERTIFY_MAX_LEVEL && !stay.billAttached) {
      return {
        ...base, allowed: 0, ruleId: 'HOTEL_BILL_L9',
        reason: `Level 9 and above must attach the hotel bill and none is attached, so nothing is allowed (${limitText})`,
      } satisfies LineResult
    }

    const room = Math.min(paid, limitTotal)
    const gstAllowed = settings.hotelGstOnTop && stay.billAttached ? gst : 0
    const note = stay.billAttached
      ? 'bill attached'
      : level <= SELF_CERTIFY_MAX_LEVEL ? 'Level 8 and below may self-certify' : ''
    let reason = `${shareText}${limitText}; ${sharing > 1 ? 'share' : 'paid'} ${formatRupees(paid)} → ${formatRupees(room)}`
    if (gstAllowed > 0) reason += ` + GST ${formatRupees(gstAllowed)} (allowed on top of the limit, to be confirmed)`
    else if (gst > 0 && !stay.billAttached) reason += `; GST ${formatRupees(gst)} not allowed without a bill`
    else if (gst > 0) reason += `; GST ${formatRupees(gst)} not allowed (setting is off)`
    if (note) reason += ` (${note})`

    return { ...base, allowed: room + gstAllowed, ruleId: usedX ? 'HOTEL_XCITY' : sharing > 1 ? 'HOTEL_SHARE' : 'HOTEL_LIMIT', reason } satisfies LineResult
  })
}
