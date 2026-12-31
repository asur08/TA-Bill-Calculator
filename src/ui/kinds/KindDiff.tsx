import { formatRupees } from '../../rules'
import type { KindComparison } from '../../codec/kindCodec'
import type { Paise } from '../../rules/money'

const amount = (p: Paise | null, missing: string) => (p === null ? missing : formatRupees(p))

/** Printed figures against the figures worked out again here. */
export function KindDiff({ comparison }: { comparison: KindComparison }) {
  const { same, lineDiffs, totalDiff, versionNotes } = comparison
  if (same && versionNotes.length === 0) return <p className="ok">No differences from the printed bill</p>
  return (
    <section aria-labelledby="kind-diff-h" className="diff">
      <h3 id="kind-diff-h">{same ? 'No differences from the printed bill' : 'Differences from the printed bill'}</h3>
      {!same && (
        <table className="lines">
          <thead><tr><th scope="col">Item</th><th scope="col" className="num">Printed</th><th scope="col" className="num">Recalculated</th></tr></thead>
          <tbody>
            {totalDiff && (
              <tr>
                <td data-label="Item"><strong>Total allowed</strong></td>
                <td data-label="Printed" className="num">{formatRupees(totalDiff.printed)}</td>
                <td data-label="Recalculated" className="num">{formatRupees(totalDiff.recalculated)}</td>
              </tr>
            )}
            {lineDiffs.map((d) => (
              <tr key={d.id}>
                <td data-label="Item">{d.label}</td>
                <td data-label="Printed" className="num">{amount(d.printed, 'not on the bill')}</td>
                <td data-label="Recalculated" className="num">{amount(d.recalculated, 'not recalculated')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {versionNotes.length > 0 && (<><p>Versions that differ, which may explain the figures:</p><ul>{versionNotes.map((s) => <li key={s}>{s}</li>)}</ul></>)}
    </section>
  )
}
