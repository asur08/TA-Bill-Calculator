import type { LocalDate, LocalDateTime } from './datetime'
import type { Paise } from './money'
import type { AirClass, TrainClass } from './rates'
import type { RuleId } from './ruleRefs'
import type { Settings } from './settings'

export type { LocalDate, LocalDateTime, Paise, AirClass, TrainClass, RuleId, Settings }

export type Mode = 'air' | 'train' | 'road'
/** `deptVehicle`: a Government (department) vehicle. It costs the officer nothing, so no TA is paid for the journey. */
export type RoadKind = 'acBus' | 'bus' | 'ownCar' | 'taxi' | 'auto' | 'ownTwoWheeler' | 'deptVehicle'

/** The classes each mode accepts (also used for the form's drop-downs). */
export const AIR_CLASSES: AirClass[] = ['business', 'club', 'economy']
export const TRAIN_CLASSES: TrainClass[] = ['EC', '1AC', '2AC', 'FC', '3AC', 'CC', 'SL', '2S']
export const ROAD_KINDS: RoadKind[] = ['acBus', 'bus', 'ownCar', 'taxi', 'auto', 'ownTwoWheeler', 'deptVehicle']

export interface Officer {
  name: string
  designation: string
  employeeId: string
  payLevel: number
  basicPay: Paise
  headquarters: string
}

export interface Journey {
  id: string
  from: string
  to: string
  mode: Mode
  /** '' only while not chosen yet: a journey received in a team link comes without a class. */
  travelClass: AirClass | TrainClass | RoadKind | ''
  departure: LocalDateTime
  arrival: LocalDateTime
  farePaid: Paise
  /** One ticket bought for the whole team: its total and the officers on it. The officer's fare is then the equal share. */
  groupTicket?: { total: Paise; officers: number }
  ticketNo: string
  // air
  /** Scheduled reporting time at the airport, from the ticket: time away starts here for a flight (SR 71 note 1). */
  reportingTime?: LocalDateTime
  bookingAgent?: string
  boardingPassAttached?: boolean
  /** Higher class travelled, or Level 5 and below flying: the entitled-class train fare. */
  entitledClassFare?: Paise
  /** Level 5 and below flying: was the flight allowed in advance by the competent authority? */
  airPermission?: 'yes' | 'no'
  // road
  km?: number
  notifiedRatePerKm?: Paise
  // train / road
  /** 'premium' = Premium, Suvidha, Shatabdi, Rajdhani, Duronto (OM para 2 A(ii)). */
  trainType?: 'regular' | 'premium'
  /** Road journey between places connected by rail (OM para 2 A(iii)(b)). */
  railConnected?: boolean
  /**
   * This leg is a local journey: inside the city or municipal limits of the office (SR 71 note 3). Road journeys only.
   * A claim can hold local legs and outstation tours together.
   */
  local?: boolean
  /** Local journey: distance in km from the office to the duty place. Must be more than 0 when `local` is ticked. */
  localKm?: number
}

export interface HotelStay {
  id: string
  checkIn: LocalDate
  checkOut: LocalDate
  /** Room charge, without GST. */
  amountPaid: Paise
  hotelName: string
  city: string
  billAttached: boolean
  gstPaid?: Paise
  /** The hotel's bill number. */
  billNo?: string
  /** Adults the hotel bill shows. */
  adultsOnBill?: number
  /** Officers who shared the room, when not a team trip (blank means 1). */
  roomOfficers?: number
  /** In a team trip: the seats (1 to the team size) of the officers in the room. */
  seats?: number[]
}

export interface TaxiDay {
  id: string
  date: LocalDate
  amount: Paise
  vehicleNo: string
  km?: number
}

export interface OtherDetails {
  /** Purpose of the journey, printed in column 9 of the bill. */
  purpose?: string
  advance: Paise
  leaveCombined: boolean
  onTraining: boolean
}

/** The sanctioning authority's / checker's answer to a flag. */
export type Decision = 'allow' | 'restrict'

/** Stage 4 (transfer, training, LTC) will add other kinds. */
/** The claim format. 2 added team trips, shared rooms and group tickets (all optional); 1 claims are upgraded on opening. */
export const CLAIM_SCHEMA_VERSION = 2

export interface Claim {
  schemaVersion: 2
  kind: 'tour'
  claimId: string
  createdOn: LocalDate
  submittedOn: LocalDate
  officer: Officer
  journeys: Journey[]
  hotelStays: HotelStay[]
  localTaxi: TaxiDay[]
  other: OtherDetails
  decisions: Record<string, Decision>
  /** A team trip: which team, how many officers, this officer's seat, and the shared part as last shared or received. */
  team?: TeamInfo
}

export interface TeamInfo { id: string; size: number; seat: number; revision: number; base: TeamTrip }

/** A journey as shared with the team: no class, fare or ticket. */
export type TeamJourney = Pick<Journey, 'id' | 'from' | 'to' | 'mode' | 'departure' | 'arrival' | 'reportingTime'>
/** A room as shared with the team, with the seats of the officers in it. */
export type TeamHotel =
  Pick<HotelStay, 'id' | 'checkIn' | 'checkOut' | 'hotelName' | 'city' | 'amountPaid' | 'gstPaid' | 'billNo' | 'adultsOnBill'> & { seats: number[] }

/** The shared part of a team trip, as it travels in the team link or file. Nothing personal is in it. */
export interface TeamTrip {
  v: 1
  id: string
  revision: number
  size: number
  purpose?: string
  journeys: TeamJourney[]
  hotels: TeamHotel[]
}

export type LineCategory = 'fare' | 'food' | 'hotel' | 'taxi'

export interface LineResult {
  id: string
  category: LineCategory
  date?: LocalDate
  label: string
  claimed: Paise
  allowed: Paise
  reason: string
  ruleId: RuleId
  flagId?: string
}

export interface Flag {
  id: string
  lineId: string
  ruleId: RuleId
  question: string
  options: { choice: Decision; label: string; amount: Paise }[]
  /** What counts until someone decides. */
  provisional: Decision
  decided?: Decision
}

export interface Warning {
  code: RuleId
  severity: 'info' | 'warning' | 'decision'
  message: string
}

export interface ChecklistItem { id: string; text: string }
export interface ValidationError { field: string; message: string }

export interface ClaimResult {
  errors: ValidationError[]
  lines: LineResult[]
  flags: Flag[]
  warnings: Warning[]
  checklist: ChecklistItem[]
  subtotals: Record<LineCategory, Paise>
  totalClaimed: Paise
  totalAllowedExact: Paise
  totalAllowed: Paise
  advance: Paise
  netPayable: Paise
  provisional: boolean
  engineVersion: string
  ratesVersion: string
  settingsUsed: Settings
}
