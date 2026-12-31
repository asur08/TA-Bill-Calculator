import type { ReactNode } from 'react'
import { pendingText } from '../../codec/medCodec'
import { formatDate, formatRupees } from '../../rules'
import { FACILITY_NAMES, WARD_NAMES, type MedLine, type MedResult } from '../../rules/medical'
import { Checklist } from '../result/Checklist'

/** The bill table and totals: the same component on the officer's screen, the checker's screen and in print. */
export function MedLinesTable({ result, amountFor, label = 'Medical bill lines' }: { result: MedResult; amountFor?: (l: MedLine) => ReactNode; label?: string }) {
  return (
    <table className="lines" aria-label={label}>
      <thead>
        <tr><th scope="col">Bill item</th><th scope="col">CGHS code</th><th scope="col" className="num">Amount claimed</th><th scope="col" className="num">Rate</th><th scope="col" className="num">Amount allowed</th><th scope="col">Reason</th></tr>
      </thead>
      <tbody>
        {result.lines.map((l) => (
          <tr key={l.id}>
            <td data-label="Bill item">{l.label}{l.qty > 1 ? ` (× ${l.qty})` : ''}{l.date ? <span className="sub"> {formatDate(l.date)}</span> : null}</td>
            <td data-label="CGHS code">{l.code}</td>
            <td data-label="Amount claimed" className="num">{formatRupees(l.claimed)}</td>
            <td data-label="Rate" className="num">{l.rate === null ? '' : formatRupees(l.rate)}</td>
            <td data-label="Amount allowed" className="num">{amountFor?.(l) ?? (l.allowed === null ? <span className="pending">Needs checker decision</span> : formatRupees(l.allowed))}</td>
            <td data-label="Reason" className="reason">{l.reason}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function MedTotals({ result, label = 'Medical totals' }: { result: MedResult; label?: string }) {
  const pending = pendingText(result.pendingCount, result.pendingClaimed)
  const rows: [string, string][] = [
    ['Total claimed', formatRupees(result.totalClaimed)],
    ['Total allowed', `${formatRupees(result.totalAllowed)}${pending ? ` ${pending}` : ''}`],
    ['Difference', formatRupees(result.difference)],
    ['Items pending', String(result.pendingCount)],
  ]
  if (result.advance > 0) rows.push(['Advance taken', formatRupees(result.advance)])
  rows.push([result.netPayable < 0 ? 'Refund due from the officer' : 'Net payable', formatRupees(Math.abs(result.netPayable))])
  return (
    <ul className="totals med-totals" aria-label={label}>
      {rows.map(([k, v]) => <li key={k}><span>{k}</span><span>{v}</span></li>)}
    </ul>
  )
}

export function MedBill({ result, amountFor }: { result: MedResult; amountFor?: (l: MedLine) => ReactNode }) {
  const b = result.basis
  return (
    <>
      {b && (
        <p className="hint">
          Tier {b.tier} rates for {b.city}, {b.facility ? FACILITY_NAMES[b.facility] : 'government hospital'}, {WARD_NAMES[b.ward]} ward. CGHS rate list of {formatDate(result.rateListDate)}.
          {result.stay ? ` Stay: ${result.stay.days} ${result.stay.days === 1 ? 'day' : 'days'}${result.stay.packageDays ? ` (package ${result.stay.packageDays} days, ${result.stay.packageCode})` : ''}.` : ''}
        </p>
      )}
      {result.pendingCount > 0 && <p className="banner">{result.pendingCount} {result.pendingCount === 1 ? 'item needs' : 'items need'} the checker's decision and {result.pendingCount === 1 ? 'is' : 'are'} not in the total.</p>}
      <MedLinesTable result={result} amountFor={amountFor} />
      <MedTotals result={result} />
      {result.warnings.length > 0 && (
        <section aria-label="Medical warnings"><h3>Warnings</h3><ul className="warnings">{result.warnings.map((w) => <li key={w.message}>{w.message}</li>)}</ul></section>
      )}
      <h3>Papers to attach</h3>
      <Checklist items={result.checklist} />
    </>
  )
}
