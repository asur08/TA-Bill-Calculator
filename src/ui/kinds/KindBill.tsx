import type { KindResult } from '../../rules/kinds/common'
import { Checklist } from '../result/Checklist'
import { KindLinesTable } from './KindLinesTable'
import { KindTotals } from './KindTotals'
import { KindWarnings } from './KindWarnings'

/** The worked-out LTC or medical bill on screen: the officer and the checker see this same component. */
export function KindBill({ result, decisions }: { result: KindResult; decisions?: React.ReactNode }) {
  const pending = result.flags.filter((f) => f.decided === undefined).length
  return (
    <>
      {pending > 0 && (
        <div role="status" className="banner">
          Provisional — {pending} {pending === 1 ? 'decision' : 'decisions'} pending
          <small>The amounts shown count until the office decides.</small>
        </div>
      )}
      <KindLinesTable lines={result.lines} />
      <KindTotals result={result} />
      {result.flags.length > 0 && (
        <section aria-labelledby="kind-flags-h">
          <h3 id="kind-flags-h">Decisions needed</h3>
          {decisions ?? (
            <ul className="flags">
              {result.flags.map((f) => (
                <li key={f.id}>
                  <p>{f.question}</p>
                  <p className={f.decided ? 'decided' : 'pending'}>
                    {f.decided ? `Decided: ${f.options.find((o) => o.choice === f.decided)?.label ?? f.decided}` : 'Pending decision'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section aria-labelledby="kind-warn-h">
        <h3 id="kind-warn-h">Warnings</h3>
        <KindWarnings warnings={result.warnings} />
      </section>
      <section aria-labelledby="kind-docs-h">
        <h3 id="kind-docs-h">Documents to attach</h3>
        <Checklist items={result.checklist} />
      </section>
    </>
  )
}
