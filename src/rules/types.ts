import type { LocalDate, LocalDateTime } from './datetime'
import type { Paise } from './money'
import type { AirClass, TrainClass } from './rates'
import type { RuleId } from './ruleRefs'
import type { Settings } from './settings'

export type { LocalDate, LocalDateTime, Paise, AirClass, TrainClass, RuleId, Settings }

export type Mode = 'air' | 'train' | 'road'
export type RoadKind = 'acBus' | 'bus' | 'ownCar' | 'taxi' | 'auto' | 'ownTwoWheeler'

/** The classes each mode accepts (also used for the form's drop-downs). */
export const AIR_CLASSES: AirClass[] = ['business', 'club', 'economy']
export const TRAIN_CLASSES: TrainClass[] = ['EC', '1AC', '2AC', 'FC', '3AC', 'CC', 'SL', '2S']
export const ROAD_KINDS: RoadKind[] = ['acBus', 'bus', 'ownCar', 'taxi', 'auto', 'ownTwoWheeler']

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
