/** The rules each medical line or question rests on, as printed beside it. */
export const MED_RULES = {
  cghsRate: 'CGHS rate for the city, hospital type and ward — CGHS rate notification dt 03.10.2025',
  noCode: 'Item not matched to a CGHS rate — decision of the competent authority',
  room: 'Room rent up to the CGHS limit for the entitled ward — CGHS OM dt 12.04.2023',
  icu: 'ICU charges up to the CGHS limit — CGHS OM dt 12.04.2023',
  medicine: 'Medicines at the price paid, on prescription — CGHS orders on reimbursement',
  implant: 'Implants at the CGHS ceiling rate — CGHS orders on implants',
  other: 'Other items — decision of the competent authority',
  emergency: 'Emergency treatment in a hospital not on the CGHS list — CGHS orders on emergency treatment',
  referral: 'Treatment on CGHS referral at an empanelled hospital — CGHS orders on referral',
  dependent: 'Family members for CGHS — CGHS rules on dependent family members',
} as const
