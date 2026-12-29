/** Sharing one bill between officers: a hotel room shared by a team, or one ticket bought for the whole team. */
import type { HotelStay, Paise } from './types'

/** Most officers that can share one room or one ticket. */
export const MAX_SHARING = 6
/** Most adults a hotel bill can show (a check on typing mistakes). */
export const MAX_ADULTS_ON_BILL = 10

/** One officer's equal share of a bill, to the nearest paise. */
export function splitShare(total: Paise, officers: number): Paise {
  return Math.round(total / Math.max(1, officers))
}

/** How many officers stayed in the room: the seats picked in a team trip, else the number entered, else 1. */
export function officersInRoom(stay: HotelStay): number {
  if (stay.seats && stay.seats.length > 0) return stay.seats.length
  return stay.roomOfficers && stay.roomOfficers > 0 ? stay.roomOfficers : 1
}
