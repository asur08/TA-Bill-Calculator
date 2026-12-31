import type { ChecklistItem } from '../types'
import type { LtcClaim } from './types'

/** Papers to attach to an LTC claim. */
export function ltcChecklist(c: LtcClaim): ChecklistItem[] {
  const items: ChecklistItem[] = [{ id: 'tickets', text: 'Tickets of every journey (with fare)' }]
  if (c.journeys.some((j) => j.mode === 'air')) items.push({ id: 'boarding', text: 'Boarding passes' })
  items.push(
    { id: 'leave', text: 'Leave sanction order' },
    { id: 'ltcType', text: 'Declaration: home town / anywhere in India, and LTCs already used in this block' },
    { id: 'family', text: 'Family declaration (who travelled, their age, dependence)' },
  )
  if (c.advance > 0) items.push({ id: 'advance', text: 'LTC advance sanction order' })
  if (c.encash) items.push({ id: 'encash', text: 'Leave encashment sanction' })
  return items
}
