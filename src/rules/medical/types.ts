/** A medical reimbursement claim (CGHS, serving officer). Separate from TA and LTC claims. */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { Decision, Officer } from '../types'

export const MED_SCHEMA_VERSION = 1

export type Ward = 'general' | 'semiPrivate' | 'private'
export type Tier = 'I' | 'II' | 'III'
export type HospitalKind = 'nabh' | 'nonNabh' | 'superSpeciality'
export type TreatmentType = 'emergency' | 'referral' | 'opd'
export type PatientRelation = 'self' | 'spouse' | 'son' | 'daughter' | 'father' | 'mother' | 'other'
export type ItemGroup = 'package' | 'procedure' | 'investigation' | 'consultation' | 'room' | 'icu' | 'medicine' | 'implant' | 'other'

export const WARDS: Ward[] = ['general', 'semiPrivate', 'private']
export const TIERS: Tier[] = ['I', 'II', 'III']
export const HOSPITAL_KINDS: HospitalKind[] = ['nabh', 'nonNabh', 'superSpeciality']
export const TREATMENT_TYPES: TreatmentType[] = ['emergency', 'referral', 'opd']
export const PATIENT_RELATIONS: PatientRelation[] = ['self', 'spouse', 'son', 'daughter', 'father', 'mother', 'other']
export const ITEM_GROUPS: ItemGroup[] = ['package', 'procedure', 'investigation', 'consultation', 'room', 'icu', 'medicine', 'implant', 'other']
/** Items priced from the CGHS rate list (the others are room rent, ICU, medicines, implants and other). */
export const CODED_GROUPS: ItemGroup[] = ['package', 'procedure', 'investigation', 'consultation']

export interface MedItem {
  id: string
  group: ItemGroup
  /** CGHS code, '' if none */
  code: string
  description: string
  /** Times done, or days for room rent and ICU */
  qty: number
  amountPaid: Paise
  billNo: string
}

export interface MedClaim {
  schemaVersion: 1
  kind: 'medical'
  claimId: string
  createdOn: LocalDate
  submittedOn: LocalDate
  officer: Officer
  cghsCardNo: string
  patient: { relation: PatientRelation; name: string; age: number; dependent: boolean }
  treatment: {
    type: TreatmentType
    hospitalName: string
    hospitalCity: string
    tier: Tier
    empanelled: boolean
    hospitalKind: HospitalKind
    wardTaken: Ward
    admitted: LocalDate | ''
    discharged: LocalDate | ''
    referralNo: string
    emergencyCertificate: boolean
    /** Kept on this computer and on the printed form only: never in the register, Excel or a file name. */
    diagnosis: string
  }
  items: MedItem[]
  advance: Paise
  decisions: Record<string, Decision>
}

export const WARD_NAMES: Record<Ward, string> = { general: 'General', semiPrivate: 'Semi-private', private: 'Private' }
export const HOSPITAL_KIND_NAMES: Record<HospitalKind, string> = { nabh: 'NABH', nonNabh: 'Non-NABH', superSpeciality: 'Super speciality' }
export const TREATMENT_NAMES: Record<TreatmentType, string> = { emergency: 'Emergency', referral: 'On CGHS referral', opd: 'Medicines and tests (no admission)' }
export const PATIENT_NAMES: Record<PatientRelation, string> = { self: 'Self', spouse: 'Spouse', son: 'Son', daughter: 'Daughter', father: 'Father', mother: 'Mother', other: 'Other dependent' }
export const ITEM_GROUP_NAMES: Record<ItemGroup, string> = {
  package: 'Package', procedure: 'Procedure', investigation: 'Test', consultation: 'Consultation', room: 'Room rent', icu: 'ICU',
  medicine: 'Medicines', implant: 'Implant', other: 'Other',
}
