import type { ChecklistItem } from '../types'
import { isListed, isNotListed, type MedClaim } from './types'

/** Papers to attach to a medical claim. */
export function medChecklist(c: MedClaim): ChecklistItem[] {
  const items: ChecklistItem[] = [
    { id: 'claimForm', text: 'Medical claim form, signed' },
    { id: 'card', text: c.scheme === 'cghs' ? 'Copy of the CGHS card' : 'CS(MA) identity card or certificate' },
  ]
  if (c.visit === 'inpatient') items.push({ id: 'discharge', text: 'Discharge summary' })
  items.push({ id: 'bills', text: 'Itemised hospital bills' }, { id: 'receipts', text: 'Payment receipts' })
  if (isNotListed(c.hospitalType)) items.push({ id: 'emergency', text: 'Emergency certificate from the hospital' })
  if (c.scheme === 'cghs' && isListed(c.hospitalType)) items.push({ id: 'referral', text: 'CGHS referral (where the treatment was on referral)' })
  if (c.scheme === 'csma') items.push({ id: 'permission', text: 'Permission letter, where needed' })
  return items
}
