/** Which rates a hospital is paid at. */
import { FACILITY_NAMES, type Facility } from './cghsTypes'
import { isListed, type HospitalType } from './types'

/** The facility whose rates apply, or null for a government hospital (paid as billed, TO CONFIRM). */
export function facilityFor(h: HospitalType): { facility: Facility | null; label: string } {
  if (isListed(h)) return { facility: h, label: FACILITY_NAMES[h] }
  if (h === 'notListedNabh') return { facility: 'NABH', label: 'NABH rate (hospital not on the CGHS list but NABH-accredited, emergency)' }
  if (h === 'notListed') return { facility: 'NON_NABH', label: 'NON NABH rate (hospital not on the CGHS list, emergency)' }
  return { facility: null, label: 'Government hospital' }
}

export const GOVERNMENT_REASON = 'Government hospital: paid as billed (TO CONFIRM)'
