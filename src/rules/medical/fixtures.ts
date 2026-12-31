/** Test data for medical claims. The rates come from the real CGHS list in src/data. */
import rates from '../../data/cghs-rates.json'
import type { RateBook } from './cghsTypes'
import type { MedClaim, MedItem } from './types'

export const realBook = rates as unknown as RateBook

export function cghsItem(code: string, billed: number, o: Partial<MedItem> = {}): MedItem {
  return { id: code.toLowerCase(), kind: 'cghs', code, description: '', date: '', qty: 1, billed, mode: 'normal', ...o }
}

/** Basic pay Rs 45,000 (semi-private ward), CGHS card, NABH hospital in Kochi, 01.06.2026 to 05.06.2026, AG001 billed Rs 60,000. */
export function medClaim(o: Partial<MedClaim> = {}): MedClaim {
  return {
    schemaVersion: 2, kind: 'medical', claimId: 'MED-TEST-0001', createdOn: '2026-06-20', submittedOn: '2026-06-20',
    officer: { name: 'R. Pillai', designation: 'Inspector', employeeId: 'E2001', payLevel: 7, basicPay: 4500000, headquarters: 'Kochi' },
    scheme: 'cghs', cardNo: 'CGHS-12345', patient: 'spouse',
    hospitalType: 'NABH', hospitalName: 'City Hospital', city: 'Kochi',
    visit: 'inpatient', admitted: '2026-06-01', discharged: '2026-06-05', opdDate: '', wardStayed: 'SEMI',
    rateListDate: '2025-10-13',
    items: [cghsItem('AG001', 6000000)],
    advance: 0, decisions: {},
    ...o,
  }
}
