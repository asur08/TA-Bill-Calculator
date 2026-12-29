import { useEffect, useState } from 'react'
import type { RegisterEntry } from '../../register/entry'
import { findRegisterOverlaps, findSharedDays } from '../../register/overlap'
import type { Register } from '../../register/register'
import { roomIssues } from '../../register/roomChecks'
import { teamCompare } from '../../register/teamCompare'
import { TeamCompareView } from '../checker/TeamCompareView'
import { formatRupees } from '../../rules'
import { todayLocal } from '../claimFactory'
import { formatDateTime } from '../format'

/** The bills passed in this browser, newest first, with an Excel export. */
export function RegisterScreen({ register }: { register: Register }) {
  const [entries, setEntries] = useState<RegisterEntry[] | null>(null)
  const [problem, setProblem] = useState('')

  useEffect(() => {
    let on = true
    register.list().then(
      (list) => { if (on) setEntries(list) },
      () => { if (on) setProblem('Could not read the register in this browser. Private browsing or blocked storage can cause this.') },
    )
    return () => { on = false }
  }, [register])

  const rooms = entries ? roomIssues(entries) : []
  const teams = entries ? teamCompare(entries.map((e) => ({ claimId: e.claimId, claim: e.claim, allowed: e.totalAllowed }))) : []

  const exportExcel = async () => {
    if (!entries) return
    try {
      const { downloadRegister } = await import('../../register/excel')
      downloadRegister(entries, todayLocal())
    } catch {
      setProblem('Could not create the Excel file.')
    }
  }

  return (
    <section>
      <h2>Register</h2>
      <p>Bills passed by the accounts section on this computer. The register is kept in this browser only.</p>
      {problem && <p role="alert" className="error">{problem}</p>}
      {entries && entries.length === 0 && <p>No bills have been passed in this browser yet.</p>}
      {rooms.length > 0 && (
        <section className="error-box" aria-label="Hotel bills to check">
          <h3>Hotel bills to check</h3>
          <ul>{rooms.map((r) => <li key={r.kind + r.billNo + r.claimIds.join()}>{r.message}: {r.claimIds.join(', ')}</li>)}</ul>
        </section>
      )}
      {entries && entries.length > 0 && (
        <table className="lines" aria-label="Passed bills">
          <thead>
            <tr>
              <th scope="col">Passed on</th><th scope="col">Claim ID</th><th scope="col">Officer</th>
              <th scope="col">Tour</th><th scope="col" className="num">Allowed</th><th scope="col" className="num">Warnings</th><th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const overlaps = findRegisterOverlaps(entries, e)
              const shared = findSharedDays(entries, e)
              return (
                <tr key={e.claimId}>
                  <td data-label="Passed on">{formatDateTime(e.passedAt)}</td>
                  <td data-label="Claim ID">{e.claimId}</td>
                  <td data-label="Officer">{e.employeeId.trim() ? `${e.officerName} (${e.employeeId})` : e.officerName}</td>
                  <td data-label="Tour">{formatDateTime(e.tourStart)} to {formatDateTime(e.tourEnd)}</td>
                  <td data-label="Allowed" className="num">{formatRupees(e.totalAllowed)}</td>
                  <td data-label="Warnings" className="num">{e.warningCount}</td>
                  <td data-label="Notes">
                    {overlaps.length > 0 && <span className="error">Overlaps with {overlaps.map((o) => o.claimId).join(', ')}</span>}
                    {[...new Set(rooms.filter((r) => r.claimIds.includes(e.claimId)).map((r) => r.billNo))].map((no) => (
                      <span key={no} className="error">Hotel bill {no} also claimed by another officer</span>
                    ))}
                    {shared.length > 0 && <span className="note">Shares a day with {shared.map((o) => o.entry.claimId).join(', ')}</span>}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {teams.length > 0 && (
        <section aria-labelledby="teams-h">
          <h3 id="teams-h">Team trips</h3>
          <TeamCompareView groups={teams} />
        </section>
      )}
      <div className="actions">
        <button type="button" className="primary" disabled={!entries || entries.length === 0} onClick={exportExcel}>Export to Excel</button>
      </div>
    </section>
  )
}
