/** Designations offered on the officer form, with the pay level each one usually carries. */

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
  { name: 'Executive Assistant', level: 6, toConfirm: true },
  { name: 'Tax Assistant', level: 4 },
  { name: 'Lower Division Clerk', level: 2 },
  { name: 'Head Havaldar', level: 2, toConfirm: true },
  { name: 'Havaldar', level: 1 },
  { name: 'Multi-Tasking Staff', level: 1 },
]

const clean = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

/** The listed designation with this name (case and spaces ignored), or null for anything else. */
export function designationNamed(name: string): Designation | null {
  const n = clean(name)
  return DESIGNATIONS.find((d) => clean(d.name) === n) ?? null
}
