/**
 * THE printed bill: the office's TA Bill for Tour form (Part A, Part B with the worked-out figures and the QR code,
 * the certificates), followed by an annexure showing how each amount was worked out. It is the only component used
 * for paper, and it takes plain props.
 */
import { formatDate, type Claim, type ClaimResult } from '../../rules'
import { Checklist } from '../result/Checklist'
import { LinesTable } from '../result/LinesTable'
import { Totals } from '../result/Totals'
import { WarningsList } from '../result/WarningsList'
import { QrBlock } from './QrBlock'
import { TaBillForm } from './TaBillForm'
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
  const qr = (
    <div className="qr-row">
      <div className="qr-box">
        {qrText !== null ? (
          <QrBlock text={qrText} />
        ) : (
          <p className="qr-missing">Claim too large for a QR code — submit file <strong>{fileName}</strong> with this bill.</p>
        )}
      </div>
      <div className="foot-text">
        <p>For the Bill Section: scan this code with the TA Bill Calculator&apos;s checker to recalculate the bill.</p>
        <p className="versions">Claim {claim.claimId} · Calculation {result.engineVersion} · Rates {result.ratesVersion}</p>
      </div>
    </div>
  )

  return (
    <article className="printable-bill" aria-label="Printable bill">
      <TaBillForm claim={claim} result={result} qr={qr} />

      <section className="annexure" aria-labelledby="annex-h">
        <h2 id="annex-h">Annexure — How the amounts were worked out</h2>
        <p className="sub">
          {o.name}, {o.designation}{o.employeeId.trim() ? ` (Employee ID ${o.employeeId})` : ''} · Claim {claim.claimId} · Submitted on {formatDate(claim.submittedOn)}
        </p>

        {pending.length > 0 && (
          <p className="provisional">
            Provisional — {pending.length} {pending.length === 1 ? 'decision' : 'decisions'} pending. The lower figure counts until the sanctioning authority decides.
          </p>
        )}

        <h3>Amounts</h3>
        <LinesTable lines={result.lines} />
        <Totals result={result} />

        {result.warnings.length > 0 && (
          <>
            <h3>Warnings</h3>
            <WarningsList warnings={result.warnings} />
          </>
        )}

        <h3>Documents attached</h3>
        <Checklist items={result.checklist} />

        <p className="note">
          Earlier higher entitlements that the 2017 revision would lower continue under the earlier orders — OM para 4.
          This calculator does not apply that protection; checker to confirm if relevant.
        </p>
        <p className="versions">Calculation {result.engineVersion} · Rates {result.ratesVersion}</p>
      </section>
    </article>
  )
}
