/** A team's bills side by side: one column per officer, cells not as in the team trip highlighted. */
import { formatRupees } from '../../rules'
import type { TeamGroup } from '../../register/teamCompare'

export function TeamCompareView({ groups }: { groups: TeamGroup[] }) {
  return (
    <>
      {groups.map((g) => (
        <section key={g.teamId} className="team-compare" aria-label={`Team ${g.teamId}`}>
          <h4>Team trip {g.teamId}: {g.members.length} of {g.size} officers</h4>
          {g.warnings.length > 0 && <ul className="error-box">{g.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
          <div className="table-scroll">
            <table className="lines" aria-label={`Team trip ${g.teamId}`}>
              <thead>
                <tr>
                  <th scope="col">Journey or room</th>
                  {g.members.map((m) => <th scope="col" key={m.claimId}>Officer {m.seat}: {m.name} ({m.claimId})</th>)}
                </tr>
              </thead>
              <tbody>
                {g.rows.map((r) => (
                  <tr key={r.label + r.cells.map((c) => c?.text).join()}>
                    <th scope="row">{r.label}</th>
                    {r.cells.map((c, i) => (
                      <td key={i} data-label={`Officer ${g.members[i].seat}`} className={c?.differs ? 'differs' : undefined}>
                        {c ? c.text : '—'}
                        {c?.differs && <><br /><strong>differs from team trip</strong></>}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th scope="row">Allowed</th>
                  {g.members.map((m) => <td key={m.claimId} data-label={`Officer ${m.seat}`} className="num">{formatRupees(m.allowed)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  )
}
