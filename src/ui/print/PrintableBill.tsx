/**
 * THE printed bill. It is the only component used for paper, and it takes plain props,
 * so the office can replace it with its official form without touching anything else.
 */
import { CLASS_NAMES, formatDate, formatRupees, type Claim, type ClaimResult } from '../../rules'
import { Checklist } from '../result/Checklist'
import { LinesTable } from '../result/LinesTable'
import { Totals } from '../result/Totals'
import { WarningsList } from '../result/WarningsList'
import { formatDateTime } from '../format'
import { QrBlock } from './QrBlock'
import './print.css'

interface Props {
  claim: Claim
  result: ClaimResult
  /** The text for the QR code, or null when the claim is too big for one (then the .tabill file goes with the bill). */
  qrText: string | null
  fileName: string
}

export function PrintableBill({ claim, result, qrText, fileName }: Props) {
  const o = claim.officer
  const pending = result.flags.filter((f) => f.decided === undefined)
  return (
    <article className="printable-bill" aria-label="Printable bill">
      <header>
        <h1>Tour Travelling Allowance Bill</h1>
        <p className="sub">Prepared with the TA Bill Calculator</p>
      </header>

      <section className="officer-block">
        <dl>
          <dt>Name</dt><dd>{o.name}</dd>
          <dt>Designation</dt><dd>{o.designation}</dd>
          <dt>Employee ID</dt><dd>{o.employeeId}</dd>
          <dt>Pay level</dt><dd>{o.payLevel}</dd>
          <dt>Basic pay</dt><dd>{formatRupees(o.basicPay)}</dd>
          <dt>Headquarters</dt><dd>{o.headquarters}</dd>
          <dt>Claim ID</dt><dd>{claim.claimId}</dd>
          <dt>Submitted on</dt><dd>{formatDate(claim.submittedOn)}</dd>
        </dl>
      </section>

      {pending.length > 0 && (
        <p className="provisional">
          Provisional — {pending.length} {pending.length === 1 ? 'decision' : 'decisions'} pending. The lower figure counts until the sanctioning authority decides.
        </p>
      )}

      <section>
        <h2>Journeys</h2>
        <table className="journeys">
          <thead>
            <tr>
              <th scope="col">Journey</th><th scope="col">Class</th><th scope="col">Departure</th>
              <th scope="col">Arrival</th><th scope="col" className="num">Fare paid</th><th scope="col">Ticket or PNR</th>
            </tr>
          </thead>
          <tbody>
            {claim.journeys.map((j) => (
              <tr key={j.id}>
                <td>{j.from} to {j.to}</td>
                <td>{CLASS_NAMES[j.travelClass] ?? j.travelClass}</td>
                <td>{formatDateTime(j.departure)}</td>
                <td>{formatDateTime(j.arrival)}</td>
                <td className="num">{formatRupees(j.farePaid)}</td>
                <td>{j.ticketNo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Amounts</h2>
        <LinesTable lines={result.lines} />
        <Totals result={result} />
      </section>

      {result.warnings.length > 0 && (
        <section>
          <h2>Warnings</h2>
          <WarningsList warnings={result.warnings} />
        </section>
      )}

      <section>
        <h2>Documents attached</h2>
        <Checklist items={result.checklist} />
      </section>

      <section className="signatures">
        <div><span className="sign-line" /><p>Signature of the officer</p></div>
        <div><span className="sign-line" /><p>Checked by</p></div>
        <div><span className="sign-line" /><p>Sanctioning authority</p></div>
      </section>

      <footer>
        <div className="qr-box">
          {qrText !== null ? (
            <QrBlock text={qrText} />
          ) : (
            <p className="qr-missing">Claim too large for a QR code — submit file <strong>{fileName}</strong> with this bill.</p>
          )}
        </div>
        <div className="foot-text">
          <p className="note">
            Earlier higher entitlements that the 2017 revision would lower continue under the earlier orders — OM para 4.
            This calculator does not apply that protection; checker to confirm if relevant.
          </p>
          <p className="versions">Calculation {result.engineVersion} · Rates {result.ratesVersion}</p>
        </div>
      </footer>
    </article>
  )
}
