/** What working out a medical claim gives: one line per bill item, warnings, papers to attach and totals. */
import type { LocalDate } from '../datetime'
import type { Paise } from '../money'
import type { ChecklistItem, ValidationError } from '../types'
import type { Facility, Tier, Ward } from './cghsTypes'

export interface MedLine {
  /** 'item:<item id>' — the key the checker's decisions use. */
  id: string
  code: string
  label: string
  date: LocalDate | ''
  qty: number
  claimed: Paise
  /** The CGHS rate of one unit for this hospital and ward (null when there is none). */
  rate: Paise | null
  /** null while it needs the checker's decision: then it is not in the total. */
  allowed: Paise | null
  pending: boolean
  /** The checker has decided this line. */
  decided?: boolean
  reason: string
}

export interface MedWarning { code: string; message: string }
export interface MedStay { days: number; packageDays: number | null; packageCode: string | null }

export interface MedResult {
  errors: ValidationError[]
  lines: MedLine[]
  warnings: MedWarning[]
  checklist: ChecklistItem[]
  stay: MedStay | null
  totalClaimed: Paise
  /** Sum of allowed lines, with paise. */
  totalAllowedExact: Paise
  /** The total as paid (rounded per the settings). */
  totalAllowed: Paise
  /** Claimed minus allowed, for the lines that are not pending. */
  difference: Paise
  pendingCount: number
  pendingClaimed: Paise
  advance: Paise
  netPayable: Paise
  rateListDate: string
  engineVersion: string
  basis: { tier: Tier; facility: Facility | null; ward: Ward; city: string } | null
}
