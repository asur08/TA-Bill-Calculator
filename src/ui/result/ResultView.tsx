import { useMemo } from 'react'
import type { Claim, ClaimResult } from '../../rules'
import { downloadText } from '../download'
import { billExport } from '../print/billExport'
import { printBill } from './printTitle'
import { Checklist } from './Checklist'
import { LinesTable } from './LinesTable'
import { Totals } from './Totals'
import { WarningsList } from './WarningsList'

/** The worked-out bill. The officer and the checker see this same component, so they cannot see different figures. */
export function ResultView({ claim, result, showActions = true }: { claim: Claim; result: ClaimResult; showActions?: boolean }) {
  const failed = result.errors.length > 0
  const exp = useMemo(() => (failed || !showActions ? null : billExport(claim, result)), [claim, result, failed, showActions])
  const pending = result.flags.filter((f) => f.decided === undefined).length

  if (failed) {
    return (
      <section aria-labelledby="result-h">
        <h2 id="result-h">Result</h2>
        <div role="alert" className="error-box">
          <p>This claim cannot be worked out yet. Please fix:</p>
          <ul>{result.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
        {showActions && <p><a href="#/officer">Back to the form</a></p>}
      </section>
    )
  }

  return (
    <section aria-labelledby="result-h">
      <h2 id="result-h">Result</h2>
      {pending > 0 && (
        <div role="status" className="banner">
          Provisional — {pending} {pending === 1 ? 'decision' : 'decisions'} pending
          <small>The lower figure counts until the sanctioning authority decides.</small>
        </div>
      )}

      <LinesTable lines={result.lines} />
      <Totals result={result} />

      {result.flags.length > 0 && (
        <section aria-labelledby="flags-h">
          <h3 id="flags-h">Decisions needed</h3>
          <ul className="flags">
            {result.flags.map((f) => (
              <li key={f.id}>
                <p>{f.question}</p>
                <ul>
                  {f.options.map((o) => <li key={o.choice}>{o.label}</li>)}
                </ul>
                <p className={f.decided ? 'decided' : 'pending'}>
                  {f.decided ? `Decided: ${f.options.find((o) => o.choice === f.decided)!.label}` : 'Pending decision'}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="warn-h">
        <h3 id="warn-h">Warnings</h3>
        <WarningsList warnings={result.warnings} />
      </section>

      <section aria-labelledby="docs-h">
        <h3 id="docs-h">Documents to attach</h3>
        <Checklist items={result.checklist} />
      </section>

      {exp && (
        <>
          <p className="hint">
            Download PDF keeps a digital copy of the bill: in the print window, choose "Save as PDF" as the printer (Chrome remembers it next time).
            Download the .tabill file and give it to the accounts section with the printed bill; they open it on the Checker tab to check the bill.
          </p>
          <p className="hint">
            The bill prints without the browser's own header and footer. If the print window still shows a date and web address at the top and bottom of the page,
            untick "Headers and footers" under "More settings" and set "Margins" to "Default".
          </p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => printBill(claim)}>Print</button>
            <button type="button" onClick={() => printBill(claim)}>Download PDF</button>
            <button type="button" onClick={() => downloadText(exp.fileName, exp.text)}>Download .tabill</button>
            <a className="button-link" href="#/pfms">PFMS entry sheet</a>
            <a className="button-link" href="#/officer">Back to the form</a>
          </div>
        </>
      )}
    </section>
  )
}
