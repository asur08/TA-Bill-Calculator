import { formatRupees, ruleLabel, type LineResult } from '../../rules'

/** Every line of the bill: what was claimed, what is allowed, why, and the rule applied. */
export function LinesTable({ lines, className }: { lines: LineResult[]; className?: string }) {
  return (
    <table className={`lines ${className ?? ''}`} aria-label="Bill lines">
      <thead>
        <tr>
          <th scope="col">Item</th>
          <th scope="col" className="num">Claimed</th>
          <th scope="col" className="num">Allowed</th>
          <th scope="col">Reason and rule</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id}>
            <td data-label="Item">{l.label}</td>
            <td data-label="Claimed" className="num">{formatRupees(l.claimed)}</td>
            <td data-label="Allowed" className="num">{formatRupees(l.allowed)}</td>
            <td data-label="Reason and rule">
              <div>{l.reason}</div>
              <div className="rule">{ruleLabel(l.ruleId)}</div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
