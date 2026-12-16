/** Summary of the claim: travel by air, rail and road; food, accommodation and local taxi; then the totals. */
import { claimSummary, formatRupees, type Claim, type ClaimResult, type SummaryRow } from '../../rules'

function Row({ row }: { row: SummaryRow }) {
  return (
    <tr>
      <th scope="row">{row.label}</th>
      <td>{row.detail}</td>
      <td className="num">{formatRupees(row.claimed)}</td>
      <td className="num">{formatRupees(row.allowed)}</td>
    </tr>
  )
}

function Total({ label, claimed, allowed }: { label: string; claimed?: number; allowed: number }) {
  return (
    <tr className="sum-total">
      <th scope="row" colSpan={2}>{label}</th>
      <td className="num">{claimed === undefined ? '' : formatRupees(claimed)}</td>
      <td className="num">{formatRupees(allowed)}</td>
    </tr>
  )
}

export function ClaimSummary({ claim, result }: { claim: Claim; result: ClaimResult }) {
  const s = claimSummary(claim, result)
  const net = s.netPayable
  return (
    <table className="lines summary" aria-label="Summary of the claim">
      <thead>
        <tr><th scope="col">Head</th><th scope="col">Details</th><th scope="col" className="num">Claimed</th><th scope="col" className="num">Allowed</th></tr>
      </thead>
      <tbody>
        <tr className="sum-group"><th scope="rowgroup" colSpan={4}>Travel</th></tr>
        <Row row={s.travel.air} />
        <Row row={s.travel.rail} />
        <Row row={s.travel.road} />
        <Total label="Total travel" {...s.travelTotal} />
        <tr className="sum-group"><th scope="rowgroup" colSpan={4}>Daily allowance</th></tr>
        <Row row={s.allowance.food} />
        <Row row={s.allowance.hotel} />
        <Row row={s.allowance.taxi} />
        <Total label="Total daily allowance" {...s.allowanceTotal} />
      </tbody>
      <tfoot>
        <Total label="Total" claimed={s.totalClaimed} allowed={s.totalAllowedExact} />
        {s.totalAllowed !== s.totalAllowedExact && <Total label="Total, rounded to the rupee" allowed={s.totalAllowed} />}
        {s.advance > 0 && <Total label="Less advance" allowed={s.advance} />}
        <Total label={net < 0 ? 'Recoverable from the officer' : 'Net payable'} allowed={Math.abs(net)} />
      </tfoot>
    </table>
  )
}
