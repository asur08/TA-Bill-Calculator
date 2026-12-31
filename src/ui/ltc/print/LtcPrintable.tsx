/** The printed LTC claim: the form, the certificates, then an annexure of how each amount was worked out. No QR code. */
import type { KindResult } from '../../../rules/kinds/common'
import type { LtcClaim } from '../../../rules/ltc'
import { Checklist } from '../../result/Checklist'
import { KindLinesTable } from '../../kinds/KindLinesTable'
import { ltcFormOf } from './ltcForm'
import '../../print/print.css'

const Pairs = ({ rows, totals = false }: { rows: { label: string; value: string }[]; totals?: boolean }) => (
  <dl className={totals ? 'totals' : 'pairs'}>{rows.map((r) => <div key={r.label} className="total-row"><dt>{r.label}</dt><dd>{r.value}</dd></div>)}</dl>
)

export function LtcPrintable({ claim, result }: { claim: LtcClaim; result: KindResult }) {
  const m = ltcFormOf(claim, result)
  const pending = result.flags.filter((f) => f.decided === undefined)
  return (
    <article className="printable-bill ltc-print" aria-label="Printable LTC bill">
      <h1>{m.title}</h1>
      <p className="sub">{m.subtitle}</p>
      {pending.length > 0 && <p className="provisional">PROVISIONAL — {pending.length} {pending.length === 1 ? 'decision' : 'decisions'} pending</p>}
      <h2>1. Officer</h2>
      <Pairs rows={m.officer} />
      <h2>2. LTC</h2>
      <Pairs rows={m.ltc} />
      <h2>3. Family members who travelled</h2>
      <table>
        <thead><tr><th>No.</th><th>Name</th><th>Relation</th><th className="num">Age</th></tr></thead>
        <tbody>{m.family.map((f) => <tr key={f.n}><td>{f.n}</td><td>{f.name}</td><td>{f.relation}</td><td className="num">{f.age}</td></tr>)}</tbody>
      </table>
      <h2>4. Journeys</h2>
      <table>
        <thead><tr><th>No.</th><th>Departure</th><th>From</th><th>To</th><th>Mode</th><th className="num">Persons</th><th className="num">Fare paid</th><th className="num">Allowed</th><th>Ticket / PNR</th></tr></thead>
        <tbody>
          {m.journeys.map((j) => (
            <tr key={j.n}><td>{j.n}</td><td>{j.date}</td><td>{j.from}</td><td>{j.to}</td><td>{j.mode}</td><td className="num">{j.persons}</td><td className="num">{j.fare}</td><td className="num">{j.allowed}</td><td>{j.ticket}</td></tr>
          ))}
        </tbody>
      </table>
      {m.encashment && (<><h2>5. Leave encashment</h2><p>{m.encashment}</p></>)}
      <h2>{m.encashment ? '6' : '5'}. Amount</h2>
      <Pairs rows={m.totals} totals />
      <h2>Declarations</h2>
      <ul>{m.declarations.map((d) => <li key={d}>{d}</li>)}</ul>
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
