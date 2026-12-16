import { formatRupees, type Paise } from '../../rules'
import type { Comparison } from '../../codec/codec'

const amount = (p: Paise | null, missing: string) => (p === null ? missing : formatRupees(p))

/** Printed figures against the recalculation. */
export function DiffTable({ comparison }: { comparison: Comparison }) {
  const { same, lineDiffs, totalDiff, settingDiffs } = comparison
  if (same && settingDiffs.length === 0) return <p className="ok">No differences from the printed bill</p>

  return (
    <section aria-labelledby="diff-h" className="diff">
      <h3 id="diff-h">Differences from the printed bill</h3>
      {!same && (
        <table className="lines">
          <thead>
            <tr><th scope="col">Item</th><th scope="col" className="num">Printed</th><th scope="col" className="num">Recalculated</th></tr>
          </thead>
          <tbody>
            {totalDiff && (
              <tr>
                <td data-label="Item"><strong>Total allowed</strong></td>
                <td data-label="Printed" className="num"><span className="sr">Printed </span>{formatRupees(totalDiff.printed)}</td>
                <td data-label="Recalculated" className="num"><span className="sr">Recalculated </span>{formatRupees(totalDiff.recalculated)}</td>
              </tr>
            )}
            {lineDiffs.map((d) => (
              <tr key={d.id}>
                <td data-label="Item">{d.label}</td>
                <td data-label="Printed" className="num"><span className="sr">Printed </span>{amount(d.printed, 'not on the bill')}</td>
                <td data-label="Recalculated" className="num"><span className="sr">Recalculated </span>{amount(d.recalculated, 'not recalculated')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {settingDiffs.length > 0 && (
        <>
          <p>Settings or versions that differ, which may explain the figures:</p>
          <ul>{settingDiffs.map((s) => <li key={s}>{s}</li>)}</ul>
        </>
      )}
    </section>
  )
}
