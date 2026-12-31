/** The printed medical claim: the form, the certificates, then how each amount was worked out. No QR code. */
import type { KindResult } from '../../../rules/kinds/common'
import type { MedClaim, RateBook } from '../../../rules/medical'
import { Checklist } from '../../result/Checklist'
import { KindLinesTable } from '../../kinds/KindLinesTable'
import { medFormOf } from './medForm'
import '../../print/print.css'

const Pairs = ({ rows, totals = false }: { rows: { label: string; value: string }[]; totals?: boolean }) => (
  <dl className={totals ? 'totals' : 'pairs'}>{rows.map((r) => <div key={r.label} className="total-row"><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
)

export function MedPrintable({ claim, result, book }: { claim: MedClaim; result: KindResult; book: RateBook }) {
  const m = medFormOf(claim, result, book)
  const pending = result.flags.filter((f) => f.decided === undefined)
  return (
    <article className="printable-bill med-print" aria-label="Printable medical bill">
      <h1>{m.title}</h1>
      <p className="sub">{m.subtitle}</p>
      {pending.length > 0 && <p className="provisional">PROVISIONAL — {pending.length} {pending.length === 1 ? 'decision' : 'decisions'} pending</p>}
      <h2>1. Officer</h2>
      <Pairs rows={m.officer} />
      <h2>2. Patient</h2>
      <Pairs rows={m.patient} />
      <h2>3. Treatment</h2>
      <Pairs rows={m.treatment} />
      <h2>4. Hospital bill</h2>
      <table>
        <thead><tr><th>No.</th><th>Item</th><th>CGHS code</th><th className="num">Qty</th><th className="num">Paid</th><th className="num">CGHS rate</th><th className="num">Allowed</th></tr></thead>
        <tbody>
          {m.items.map((i) => (
            <tr key={i.n}><td>{i.n}</td><td>{i.item}</td><td>{i.code}</td><td className="num">{i.qty}</td><td className="num">{i.paid}</td><td className="num">{i.cghsRate}</td><td className="num">{i.allowed}</td></tr>
          ))}
        </tbody>
      </table>
      <h2>5. Amount</h2>
      <Pairs rows={m.totals} totals />
      <h2>Certificates</h2>
      <ol>{m.certificates.map((t) => <li key={t}>{t}</li>)}</ol>
      <div className="signatures">
        <div><span className="sign-line" /><p>Signature of the officer, with date</p></div>
        <div><span className="sign-line" /><p>Checked by (accounts)</p></div>
        <div><span className="sign-line" /><p>Sanctioned by</p></div>
      </div>
      <h2>Annexure: how each amount was worked out</h2>
      <KindLinesTable lines={result.lines} />
      {pending.length > 0 && (<><h2>Decisions pending</h2><ul>{pending.map((f) => <li key={f.id}>{f.question}</li>)}</ul></>)}
      <h2>Documents attached</h2>
      <Checklist items={result.checklist} />
      <p className="versions">Calculation {result.engineVersion}; rates {result.ratesVersion}.</p>
    </article>
  )
}
