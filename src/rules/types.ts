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
  travelClass: AirClass | TrainClass | RoadKind
  departure: LocalDateTime
  arrival: LocalDateTime
  farePaid: Paise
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
  /**
   * The duty place is inside the city or municipal limits of the office (a local journey, SR 71 note 3):
   * no hotel, food at half rate, and nothing at all when the duty place is within 8 km of the office.
   */
  localJourney?: boolean
  /** Local journey: distance in km from the normal place of duty to the temporary duty place. */
  localDutyKm?: number
  freeMealsAndStay: boolean
  advance: Paise
  leaveCombined: boolean
  onTraining: boolean
}

/** The sanctioning authority's / checker's answer to a flag. */
export type Decision = 'allow' | 'restrict'

/** Stage 4 (transfer, training, LTC) will add other kinds. */
export interface Claim {
  schemaVersion: 1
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
