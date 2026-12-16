import { formatDate, tourSpan, type Claim } from '../../rules'

/**
 * The page title while printing. Browsers use it as the file name when the officer picks "Save as PDF",
 * e.g. "TA Bill - A Nair - 26.09.2026" (officer, first day of the tour).
 */
export function printTitle(claim: Claim): string {
  const name = claim.officer.name.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
  const day = formatDate(tourSpan(claim)?.firstDate ?? claim.submittedOn)
  return ['TA Bill', name, day].filter(Boolean).join(' - ')
}

/** Print (or save as PDF) with the bill's own title, then put the page title back. */
export function printBill(claim: Claim): void {
  const before = document.title
  document.title = printTitle(claim)
  try {
    window.print()
  } finally {
    document.title = before
  }
}
