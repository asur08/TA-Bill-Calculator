/** LTC block years: four calendar years from 2014, each with two halves of two years. */
import type { LocalDate } from '../datetime'
import { LTC_BLOCKS } from './ltcRates'

export interface Block { start: number; end: number; half: 1 | 2 }

export function blockOf(date: LocalDate): Block {
  const y = Number(date.slice(0, 4))
  if (!Number.isInteger(y) || y < LTC_BLOCKS.firstBlockStart) throw new RangeError(`No LTC block before ${LTC_BLOCKS.firstBlockStart}`)
  const start = LTC_BLOCKS.firstBlockStart + Math.floor((y - LTC_BLOCKS.firstBlockStart) / LTC_BLOCKS.years) * LTC_BLOCKS.years
  return { start, end: start + LTC_BLOCKS.years - 1, half: y < start + LTC_BLOCKS.years / 2 ? 1 : 2 }
}

/** '2026–2029' */
export function blockLabel(b: Block): string {
  return `${b.start}–${b.end}`
}

/** The block before this one. */
export function previousBlock(b: Block): Block {
  return { start: b.start - LTC_BLOCKS.years, end: b.end - LTC_BLOCKS.years, half: 2 }
}
