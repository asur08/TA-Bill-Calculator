import { formatRupees, type ClaimResult } from '../../rules'

/** Totals block shared by the screen and the printed bill. */
export function Totals({ result }: { result: ClaimResult }) {
  const { settingsUsed, advance, netPayable } = result
  return (
    <dl className="totals">
      <dt>Total claimed</dt>
      <dd>{formatRupees(result.totalClaimed)}</dd>
      {settingsUsed.roundTotal ? (
        <>
          <dt>Total allowed (exact)</dt>
          <dd>{formatRupees(result.totalAllowedExact)}</dd>
          <dt>Total allowed, rounded to the rupee</dt>
          <dd>{formatRupees(result.totalAllowed)}</dd>
        </>
      ) : (
        <>
          <dt>Total allowed</dt>
          <dd>{formatRupees(result.totalAllowed)}</dd>
        </>
      )}
      {advance > 0 && (
        <>
          <dt>Advance taken</dt>
          <dd>{formatRupees(advance)}</dd>
          <dt>{netPayable < 0 ? 'Refund due from the officer' : 'Net payable to the officer'}</dt>
          <dd>{formatRupees(Math.abs(netPayable))}</dd>
        </>
      )}
    </dl>
  )
}
