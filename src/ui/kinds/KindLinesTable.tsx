import { formatRupees } from '../../rules'
import type { KindLine } from '../../rules/kinds/common'

/** Every line of an LTC or medical bill: claimed, allowed, why, and the rule (same look as the TA bill's table). */
export function KindLinesTable({ lines }: { lines: KindLine[] }) {
  return (
    <table className="lines" aria-label="Bill lines">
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
              <div className="rule">{l.rule}</div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
