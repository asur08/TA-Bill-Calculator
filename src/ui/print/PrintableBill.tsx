/**
 * THE printed bill: the office's TA Bill for Tour form (Part A, Part B with the worked-out figures, the certificates),
 * followed by an annexure: a summary by head, then how each amount was worked out. It is the only component used
 * for paper, and it takes plain props.
 */
import { formatDate, type Claim, type ClaimResult } from '../../rules'
import { Checklist } from '../result/Checklist'
import { ClaimSummary } from '../result/ClaimSummary'
import { LinesTable } from '../result/LinesTable'
import { TaBillForm } from './TaBillForm'
import './print.css'

interface Props {
  claim: Claim
  result: ClaimResult
}

export function PrintableBill({ claim, result }: Props) {
  const o = claim.officer
  const pending = result.flags.filter((f) => f.decided === undefined)

  return (
    <article className="printable-bill" aria-label="Printable bill">
      <TaBillForm claim={claim} result={result} />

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

        <h3>Summary</h3>
        <ClaimSummary claim={claim} result={result} />

        <h3>Line by line</h3>
        <LinesTable lines={result.lines} />

        <h3>Documents attached</h3>
        <Checklist items={result.checklist} />

        <p className="note">
          Earlier higher entitlements that the 2017 revision would lower continue under the earlier orders — OM para 4.
          This calculator does not apply that protection; checker to confirm if relevant.
        </p>
      </section>
    </article>
  )
}
