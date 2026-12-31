/** The .medbill file: a medical claim and the figures printed on it. Its name never holds the patient or the illness. */
import {
  HOSPITAL_KINDS, ITEM_GROUPS, MED_SCHEMA_VERSION, PATIENT_RELATIONS, TIERS, TREATMENT_TYPES, WARDS, type MedClaim,
} from '../rules/medical/types'
import { makeKindCodec, type KindCodec } from './kindCodec'
import { arr, bool, dateOrBlank, level, localDate, money, obj, oneOf, rec, str, whole } from './shape'

/** Field names, shortened on the wire by their place in this list. Append only: never reorder or remove. */
export const MED_KEYS: readonly string[] = [
  'v', 'claim', 'printed', 'schemaVersion', 'kind', 'claimId', 'createdOn', 'submittedOn', 'officer', 'name', 'designation',
  'employeeId', 'payLevel', 'basicPay', 'headquarters', 'cghsCardNo', 'patient', 'relation', 'age', 'dependent', 'treatment',
  'type', 'hospitalName', 'hospitalCity', 'tier', 'empanelled', 'hospitalKind', 'wardTaken', 'admitted', 'discharged',
  'referralNo', 'emergencyCertificate', 'diagnosis', 'items', 'id', 'group', 'code', 'description', 'qty', 'amountPaid', 'billNo',
  'advance', 'decisions', 'engineVersion', 'ratesVersion', 'totalAllowed', 'lines', 'allowed',
]

const shape = obj({
  schemaVersion: (v) => v === MED_SCHEMA_VERSION,
  kind: (v) => v === 'medical',
  claimId: str,
  createdOn: localDate,
  submittedOn: dateOrBlank,
  officer: obj({ name: str, designation: str, employeeId: str, payLevel: level, basicPay: money, headquarters: str }),
  cghsCardNo: str,
  patient: obj({ relation: oneOf(...PATIENT_RELATIONS), name: str, age: whole(0, 150), dependent: bool }),
  treatment: obj({
    type: oneOf(...TREATMENT_TYPES), hospitalName: str, hospitalCity: str, tier: oneOf(...TIERS), empanelled: bool,
    hospitalKind: oneOf(...HOSPITAL_KINDS), wardTaken: oneOf(...WARDS), admitted: dateOrBlank, discharged: dateOrBlank,
    referralNo: str, emergencyCertificate: bool, diagnosis: str,
  }),
  items: arr(obj({ id: str, group: oneOf(...ITEM_GROUPS), code: str, description: str, qty: whole(0, 1000), amountPaid: money, billNo: str })),
  advance: money,
  decisions: rec(oneOf('allow', 'restrict')),
})

export function isMedClaim(v: unknown): v is MedClaim {
  return shape(v)
}

export const medCodec: KindCodec<MedClaim> = makeKindCodec<MedClaim>({ kind: 'medical', version: 1, keys: MED_KEYS, claimShape: isMedClaim, schemaVersion: MED_SCHEMA_VERSION })

/** 'MED-{employee ID or officer name}-{admission date}.medbill': the officer's details only. */
export function medFileName(c: MedClaim): string {
  const safe = (s: string) => s.trim().replace(/[^A-Za-z0-9_.-]+/g, '_')
  const id = safe(c.officer.employeeId) || safe(c.officer.name) || 'officer'
  return `MED-${id}-${c.treatment.admitted || c.createdOn}.medbill`
}
