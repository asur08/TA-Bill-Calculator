/** Designations offered on the officer form, with the pay level each one usually carries. This list is for a Directorate. */

export interface Designation {
  name: string
  /** The level filled in when the designation is picked. The officer can still change it. */
  level: number
  /** When the post can be on more than one level. */
  levels?: number[]
  /** Shown under the box when this designation is picked. */
  note?: string
  /** The office has not yet confirmed this level. */
  toConfirm?: boolean
}

const SIO_NOTE = 'Level 8, or Level 9 for senior officers. Change the pay level if needed.'

export const DESIGNATIONS: Designation[] = [
  { name: 'Additional Director General', level: 14 },
  { name: 'Additional Director', level: 13 },
  { name: 'Joint Director', level: 12 },
  { name: 'Deputy Director', level: 11 },
  { name: 'Assistant Director', level: 10 },
  { name: 'Senior Intelligence Officer', level: 8, levels: [8, 9], note: SIO_NOTE },
  { name: 'Additional Assistant Director', level: 8, levels: [8, 9], note: `The old name of Senior Intelligence Officer. ${SIO_NOTE}` },
  { name: 'Intelligence Officer', level: 7 },
  { name: 'Executive Assistant', level: 6 },
  { name: 'Tax Assistant', level: 4 },
  { name: 'Lower Division Clerk', level: 2 },
  { name: 'Head Havaldar', level: 2 },
  { name: 'Havaldar', level: 1 },
  { name: 'Multi-Tasking Staff', level: 1 },
]

/** The staff below Inspector / Intelligence Officer: the same posts in a Directorate and a Commissionerate. */
const SHARED_STAFF = DESIGNATIONS.slice(DESIGNATIONS.findIndex((d) => d.name === 'Executive Assistant'))

/** Designations offered when the officer's formation is a Commissionerate. */
export const COMMISSIONERATE_DESIGNATIONS: Designation[] = [
  { name: 'Principal Chief Commissioner', level: 17 },
  { name: 'Chief Commissioner', level: 16 },
  { name: 'Principal Commissioner', level: 15 },
  { name: 'Commissioner', level: 14 },
  { name: 'Additional Commissioner', level: 13 },
  { name: 'Joint Commissioner', level: 12 },
  { name: 'Deputy Commissioner', level: 11 },
  { name: 'Assistant Commissioner', level: 10 },
  { name: 'Superintendent', level: 8, levels: [8, 9], note: 'Level 8, or Level 9 for senior officers. Change the pay level if needed.' },
  { name: 'Inspector', level: 7 },
  ...SHARED_STAFF,
]

export const FORMATIONS = ['directorate', 'commissionerate'] as const
export type Formation = (typeof FORMATIONS)[number]
export const FORMATION_NAMES: Record<Formation, string> = { directorate: 'Directorate', commissionerate: 'Commissionerate' }

/** The designation list for a formation. */
export function designationsFor(f: Formation): Designation[] {
  return f === 'commissionerate' ? COMMISSIONERATE_DESIGNATIONS : DESIGNATIONS
}

const clean = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()
const inList = (list: Designation[], name: string) => list.find((d) => clean(d.name) === clean(name)) ?? null

/** The listed designation with this name, in either formation (case and spaces ignored), or null for anything else. */
export function designationNamed(name: string): Designation | null {
  return inList(DESIGNATIONS, name) ?? inList(COMMISSIONERATE_DESIGNATIONS, name)
}

/** The one formation whose list has this designation; null when both lists have it, or neither. */
export function formationOf(name: string): Formation | null {
  const dir = inList(DESIGNATIONS, name) !== null
  const com = inList(COMMISSIONERATE_DESIGNATIONS, name) !== null
  return dir === com ? null : dir ? 'directorate' : 'commissionerate'
}
