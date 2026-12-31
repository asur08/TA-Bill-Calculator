import { formatRupees } from '../../rules'
import type { KindResult } from '../../rules/kinds/common'

/** Totals: the exact sum, then rounded to the rupee (always, for LTC and medical bills), advance and net. */
export function totalsOf(r: KindResult): { label: string; value: string }[] {
  const rows = [
    { label: 'Total claimed', value: formatRupees(r.totalClaimed) },
    { label: 'Total allowed (exact)', value: formatRupees(r.totalAllowedExact) },
    { label: 'Total allowed, rounded to the rupee', value: formatRupees(r.totalAllowed) },
  ]
  if (r.advance > 0) rows.push({ label: 'Advance taken', value: formatRupees(r.advance) })
  rows.push({ label: r.netPayable < 0 ? 'Refund due from the officer' : 'Net payable', value: formatRupees(Math.abs(r.netPayable)) })
  return rows
}

export function KindTotals({ result }: { result: KindResult }) {
  return (
    <dl className="totals">
      {totalsOf(result).map((t) => (
        <div key={t.label} className="total-row"><dt>{t.label}</dt><dd>{t.value}</dd></div>
      ))}
    </dl>
  )
}
