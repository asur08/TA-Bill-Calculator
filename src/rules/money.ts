/** Money is held as whole paise (integers) so nothing drifts. */
export type Paise = number

/** Rupee text or number → paise. A blank box is 0; anything else that is not a number throws. */
export function rupeesToPaise(r: number | string): Paise {
  if (typeof r === 'string') {
    if (r.trim() === '') return 0
    r = Number(r.trim())
  }
  if (!Number.isFinite(r)) throw new RangeError('Amount is not a number')
  return Math.round(r * 100)
}

export function percentOf(amount: Paise, pct: number): Paise {
  return Math.round((amount * pct) / 100)
}

export function scale(amount: Paise, factor: number): Paise {
  return Math.round(amount * factor)
}

/** Nearest rupee, 50 paise goes up. */
export function roundToRupee(p: Paise): Paise {
  return Math.round(p / 100) * 100
}

/** 'Rs 5,118.75' with Indian grouping (last three digits, then twos). */
export function formatRupees(p: Paise): string {
  const sign = p < 0 ? '-' : ''
  const abs = Math.abs(Math.round(p))
  const rupees = String(Math.floor(abs / 100))
  const paise = String(abs % 100).padStart(2, '0')
  const head = rupees.slice(0, -3)
  const tail = rupees.slice(-3)
  const grouped = head ? `${head.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${tail}` : tail
  return `${sign}Rs ${grouped}.${paise}`
}
