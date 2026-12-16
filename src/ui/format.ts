import { rupeesToPaise, type Paise } from '../rules'

/** Paise as the text for a rupee box: 240000 → '2400', 28125 → '281.25', 0 → ''. */
export function rupeesText(p: Paise): string {
  return p === 0 ? '' : String(p / 100)
}

/** Text from a rupee box as paise, or null when it is not a usable amount (letters, negative, too many decimals). */
export function parseRupees(text: string): Paise | null {
  const t = text.trim()
  if (t === '') return 0
  if (!/^\d+(\.\d{0,2})?$/.test(t)) return null
  try { return rupeesToPaise(t) } catch { return null }
}
