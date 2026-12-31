/**
 * The printed medical claim. A separate component so the office's own form can replace it.
 * No QR code: the bill moves as a .medbill file.
 */
import { formatDate, formatRupees } from '../../../rules'
import { HOSPITAL_TYPE_NAMES, RELATION_NAMES, SCHEME_NAMES, WARD_NAMES, type MedClaim, type MedResult } from '../../../rules/medical'
import { MedLinesTable, MedTotals } from '../MedBill'
import { Checklist } from '../../result/Checklist'
import '../../print/print.css'

export const MED_CERTIFICATES = [
  'Certified that the patient is a member of my family as defined in the CGHS / CS(MA) rules, and is dependent on me (where not self).',
  'Certified that the amounts claimed were actually paid by me, and that the bills attached are genuine.',
  'Certified that I have not claimed and will not claim this amount from any other source, including insurance.',
]

const Pairs = ({ rows }: { rows: [string, string][] }) => (
  <dl className="pairs">{rows.map(([k, v]) => <div key={k} className="total-row"><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
)

export function MedPrintable({ claim: c, result }: { claim: MedClaim; result: MedResult }) {
  const o = c.officer
  const d = (s: string) => (s ? formatDate(s) : '')
  return (
    <article className="printable-bill med-print" aria-label="Printable medical bill">
      <h1>MEDICAL REIMBURSEMENT CLAIM ({c.scheme === 'cghs' ? 'CGHS' : 'CS(MA)'})</h1>
      <p className="sub">Standard layout: to be replaced by the office's own form</p>
      {result.pendingCount > 0 && <p className="provisional">{result.pendingCount} {result.pendingCount === 1 ? 'item needs' : 'items need'} the checker's decision</p>}
      <h2>1. Officer</h2>
      <Pairs rows={[['Name', o.name], ['Designation', o.designation], ['Employee ID', o.employeeId], ['Pay level', String(o.payLevel)], ['Basic pay', formatRupees(o.basicPay)], [SCHEME_NAMES[c.scheme], c.cardNo], ['Claim ID', c.claimId]]} />
      <h2>2. Treatment</h2>
      <Pairs rows={[
        ['Patient', RELATION_NAMES[c.patient]], ['Hospital', c.hospitalName], ['Hospital type', HOSPITAL_TYPE_NAMES[c.hospitalType]], ['City for rates', c.city],
        ...(c.visit === 'opd' ? [['OPD visit', d(c.opdDate)] as [string, string]] : [['Admitted', d(c.admitted)], ['Discharged', d(c.discharged)], ['Ward stayed in', WARD_NAMES[c.wardStayed]]] as [string, string][]),
        ['CGHS rate list', d(c.rateListDate)],
      ]} />
      <h2>3. Bill items</h2>
      <MedLinesTable result={result} label="Printed bill lines" />
      <h2>4. Amount</h2>
      <MedTotals result={result} label="Printed totals" />
      <h2>Certificates</h2>
      <ol>{MED_CERTIFICATES.map((t) => <li key={t}>{t}</li>)}</ol>
      <div className="signatures">
        <div><span className="sign-line" /><p>Signature of the officer, with date</p></div>
        <div><span className="sign-line" /><p>Checked by (accounts)</p></div>
        <div><span className="sign-line" /><p>Sanctioned by</p></div>
      </div>
      <h2>Papers attached</h2>
      <Checklist items={result.checklist} />
      <p className="versions">Calculation {result.engineVersion}; CGHS rate list of {d(result.rateListDate)}.</p>
    </article>
  )
}
