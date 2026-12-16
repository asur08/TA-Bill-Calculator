import { rupeesToPaise, type Paise } from '../rules'

/** Paise as the text for a rupee box: 35000 → '350', 12345 → '123.45', 0 → ''. */
export function rupeesText(p: Paise): string {
  return p === 0 ? '' : String(p / 100)
}

/** Text from a rupee box as paise, or null when it is not a usable amount (letters, negative, too many decimals). */
export function parseRupees(text: string): Paise | null {
  const t = text.trim()
  if (t === '') return 0
  // People paste amounts as "1,20,000.50", "Rs 1,200" or "₹1,200": the grouping commas and the sign are dropped.
  const plain = t.replace(/^(₹|rs\.?)\s*/i, '').replace(/,/g, '')
  if (!/^\d+(\.\d{0,2})?$/.test(plain)) return null
  try { return rupeesToPaise(plain) } catch { return null }
}

export { formatDateTime } from '../rules'
