import type { Warning } from '../../rules'

const TAG: Record<Warning['severity'], string> = { info: 'Note', warning: 'Warning', decision: 'For decision' }

export function WarningsList({ warnings }: { warnings: Warning[] }) {
  if (warnings.length === 0) return <p>No warnings.</p>
  return (
    <ul className="warnings">
      {warnings.map((w, i) => (
        <li key={i} className={`sev-${w.severity}`}>
          <strong>{TAG[w.severity]}: </strong>{w.message}
        </li>
      ))}
    </ul>
  )
}
