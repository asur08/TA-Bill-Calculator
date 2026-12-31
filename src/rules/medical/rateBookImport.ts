/** Used by scripts/cghs-import.mjs: a short report of an import, in plain words. */
import type { RateBookCheck } from './rateBook'

export function importReport(r: RateBookCheck): string {
  if (!r.ok) return `Not saved. ${r.problems.length} problem(s):\n${r.problems.map((p) => `- ${p}`).join('\n')}`
  const by = new Map<string, number>()
  for (const i of r.book.items) by.set(i.group, (by.get(i.group) ?? 0) + 1)
  return `${r.book.items.length} items (${[...by].map(([g, n]) => `${g} ${n}`).join(', ')}), version ${r.book.version}, from ${r.book.effectiveFrom}.`
}
