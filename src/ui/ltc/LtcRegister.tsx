import { useEffect, useState } from 'react'
import type { KindStore } from '../../register/kindStore'
import { ltcRegisterIssues } from '../../register/ltcChecks'
import type { LtcEntry } from '../../register/ltcEntry'
import { formatRupees } from '../../rules'
import { LTC_TYPE_NAMES } from '../../rules/ltc'
import { todayLocal } from '../claimFactory'
import { formatDateTime } from '../format'

/** LTC bills passed in this browser, newest first, with the checks across them and an Excel export. */
export function LtcRegister({ store }: { store: KindStore<LtcEntry> }) {
  const [entries, setEntries] = useState<LtcEntry[] | null>(null)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    let on = true
    store.list().then(
      (list) => { if (on) setEntries(list) },
      () => { if (on) setProblem('Could not read the LTC register in this browser. Private browsing or blocked storage can cause this.') },
    )
    return () => { on = false }
  }, [store])
  const issues = entries ? ltcRegisterIssues(entries) : []
  const exportExcel = async () => {
    if (!entries) return
    try {
      const { exportLtcRegister } = await import('../../register/ltcExcel')
      exportLtcRegister(entries, todayLocal())
    } catch {
      setProblem('Could not create the Excel file.')
    }
  }
  return (
    <section>
      <h2>LTC register</h2>
      <p>LTC bills passed on this computer. Kept in this browser only, apart from the TA register.</p>
      {problem && <p role="alert" className="error">{problem}</p>}
      {entries && entries.length === 0 && <p>No LTC bills have been passed in this browser yet.</p>}
      {issues.length > 0 && (
        <section className="error-box" aria-label="LTC bills to check">
          <h3>LTC bills to check</h3>
          <ul>{issues.map((i) => <li key={i.message}>{i.message}</li>)}</ul>
        </section>
      )}
      {entries && entries.length > 0 && (
        <table className="lines" aria-label="Passed LTC bills">
          <thead>
            <tr><th scope="col">Passed on</th><th scope="col">Claim ID</th><th scope="col">Officer</th><th scope="col">LTC</th><th scope="col">Block</th><th scope="col" className="num">Allowed</th></tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.claimId}>
                <td data-label="Passed on">{formatDateTime(e.passedAt)}</td>
                <td data-label="Claim ID">{e.claimId}</td>
                <td data-label="Officer">{e.employeeId.trim() ? `${e.officerName} (${e.employeeId})` : e.officerName}</td>
                <td data-label="LTC">{LTC_TYPE_NAMES[e.ltcType]}</td>
                <td data-label="Block">{e.block}, {e.half === 1 ? 'first' : 'second'} half</td>
                <td data-label="Allowed" className="num">{formatRupees(e.totalAllowed)}</td>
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
