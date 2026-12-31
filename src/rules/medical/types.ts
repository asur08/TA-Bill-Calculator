/** A medical claim (CGHS or CS(MA)). No patient name and no illness are ever entered. */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { Facility, Ward } from './cghsTypes'

export const MED_SCHEMA_VERSION = 2

export type Scheme = 'cghs' | 'csma'
export const SCHEME_NAMES: Record<Scheme, string> = { cghs: 'CGHS card', csma: 'CS(MA)' }

export const RELATIONS = ['self', 'spouse', 'son', 'daughter', 'father', 'mother', 'other'] as const
export type Relation = (typeof RELATIONS)[number]
export const RELATION_NAMES: Record<Relation, string> = { self: 'Self', spouse: 'Spouse', son: 'Son', daughter: 'Daughter', father: 'Father', mother: 'Mother', other: 'Other family member' }

/** A CGHS-listed hospital uses its own facility rates; the other two are handled by rule. */
export const HOSPITAL_TYPES = ['NABH', 'NON_NABH', 'SUPER', 'notListed', 'notListedNabh', 'government'] as const
export type HospitalType = (typeof HOSPITAL_TYPES)[number]
export const HOSPITAL_TYPE_NAMES: Record<HospitalType, string> = {
  NABH: 'CGHS-listed, NABH', NON_NABH: 'CGHS-listed, non-NABH', SUPER: 'CGHS-listed, super speciality',
  notListed: 'Not on the CGHS list (emergency only)', notListedNabh: 'Not on the CGHS list, NABH-accredited (emergency only)', government: 'Government hospital',
}
/** Not on the CGHS list: paid only in an emergency. */
export const isNotListed = (h: HospitalType) => h === 'notListed' || h === 'notListedNabh'
export const isListed = (h: HospitalType): h is Facility => h === 'NABH' || h === 'NON_NABH' || h === 'SUPER'

export type Visit = 'inpatient' | 'opd'

/** How a procedure was done, for the reductions on several procedures. */
export const MODES = ['normal', 'sameSitting', 'otherSide', 'inPackage'] as const
export type Mode = (typeof MODES)[number]
export const MODE_NAMES: Record<Mode, string> = {
  normal: 'Normal',
  sameSitting: 'Second or later procedure in the same sitting',
  otherSide: 'Other side of the same surgery',
  inPackage: 'Within the package period of an earlier procedure',
}

/** 'cghs' items carry a CGHS code; the others are free entry and always go to the checker. */
export const ITEM_KINDS = ['cghs', 'medicine', 'implant', 'other'] as const
export type ItemKind = (typeof ITEM_KINDS)[number]
export const ITEM_KIND_NAMES: Record<ItemKind, string> = { cghs: 'CGHS code', medicine: 'Medicines', implant: 'Implant not in the CGHS list', other: 'Anything else' }

export interface MedItem {
  id: string
  kind: ItemKind
  /** CGHS code ('' for free entry). */
  code: string
  /** What the item is (free entry; for a CGHS code the list's name is used). */
  description: string
  /** Date of the item; blank means the date of admission (or the OPD date). */
  date: LocalDate | ''
  /** Quantity, or days for per-day items. */
  qty: number
  billed: Paise
  mode: Mode
}

export interface MedOfficer { name: string; designation: string; employeeId: string; payLevel: number; basicPay: Paise; headquarters: string }

export interface MedClaim {
  schemaVersion: typeof MED_SCHEMA_VERSION
  kind: 'medical'
  claimId: string
  createdOn: LocalDate
  submittedOn: LocalDate | ''
  officer: MedOfficer
  scheme: Scheme
  /** CGHS card number, or the CS(MA) identity. */
  cardNo: string
  patient: Relation
  hospitalType: HospitalType
  hospitalName: string
  /** The city whose rates apply: the CGHS city, or for CS(MA) and emergencies the nearest CGHS city. */
  city: string
  visit: Visit
  admitted: LocalDate | ''
  discharged: LocalDate | ''
  opdDate: LocalDate | ''
  wardStayed: Ward
  /** effectiveFrom of the CGHS rate list this claim uses: a later list never changes it. */
  rateListDate: string
  items: MedItem[]
  advance: Paise
  /** Amounts the checker allows for items that need a decision (line id → paise). Never in the officer's file. */
  decisions: Record<string, Paise>
}
