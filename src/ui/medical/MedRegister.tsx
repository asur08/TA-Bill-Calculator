import { useEffect, useState } from 'react'
import type { KindStore } from '../../register/kindStore'
import { medRegisterIssues } from '../../register/medChecks'
import type { MedEntry } from '../../register/medEntry'
import { formatRupees } from '../../rules'
import { RELATION_NAMES } from '../../rules/medical'
import { todayLocal } from '../claimFactory'
import { formatDateTime } from '../format'

/** Medical bills passed in this browser, newest first, with the checks across them and an Excel export. */
export function MedRegister({ store }: { store: KindStore<MedEntry> }) {
  const [entries, setEntries] = useState<MedEntry[] | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let on = true
    store.list().then(
      (list) => { if (on) setEntries(list) },
      () => { if (on) setProblem('Could not read the medical register in this browser. Private browsing or blocked storage can cause this.') },
    )
    return () => { on = false }
  }, [store])
  const issues = entries ? medRegisterIssues(entries) : []
  const exportExcel = async () => {
    if (!entries) return
    try {
      const { exportMedRegister } = await import('../../register/medExcel')
      exportMedRegister(entries, todayLocal())
    } catch {
      setProblem('Could not create the Excel file.')
    }
  }
  return (
    <section>
      <h2>Medical register</h2>
      <p>Medical bills passed on this computer. Kept in this browser only, apart from the TA and LTC registers.</p>
      {problem && <p role="alert" className="error">{problem}</p>}
      {entries && entries.length === 0 && <p>No medical bills have been passed in this browser yet.</p>}
      {issues.length > 0 && (
        <section className="error-box" aria-label="Medical bills to check">
          <h3>Medical bills to check</h3>
          <ul>{issues.map((i) => <li key={i.message}>{i.message}</li>)}</ul>
        </section>
      )}
      {entries && entries.length > 0 && (
        <table className="lines" aria-label="Passed medical bills">
          <thead>
            <tr><th scope="col">Passed on</th><th scope="col">Claim ID</th><th scope="col">Officer</th><th scope="col">Patient</th><th scope="col">Hospital</th><th scope="col" className="num">Allowed</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.claimId}>
                <td data-label="Passed on">{formatDateTime(e.passedAt)}</td>
                <td data-label="Claim ID">{e.claimId}</td>
                <td data-label="Officer">{e.employeeId.trim() ? `${e.officerName} (${e.employeeId})` : e.officerName}</td>
                <td data-label="Patient">{RELATION_NAMES[e.patient]}</td>
                <td data-label="Hospital">{e.hospitalName}</td>
                <td data-label="Allowed" className="num">{formatRupees(e.totalAllowed)}{e.pendingCount > 0 ? ` (+${e.pendingCount} pending)` : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="actions">
        <button type="button" className="primary" disabled={!entries || entries.length === 0} onClick={exportExcel}>Export to Excel</button>
      </div>
    </section>
  )
}
