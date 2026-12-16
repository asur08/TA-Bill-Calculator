import type { Decision, Flag } from '../../rules'

/** One choice per flagged item. The choice is saved with the bill and the figures are recalculated. */
export function DecisionPanel({ flags, onDecide }: { flags: Flag[]; onDecide: (flagId: string, choice: Decision) => void }) {
  if (flags.length === 0) return null
  return (
    <section aria-labelledby="decide-h">
      <h3 id="decide-h">Your decision</h3>
      {flags.map((f) => (
        <fieldset key={f.id} className="card">
          <legend>{f.question}</legend>
          {f.options.map((o) => (
            <div key={o.choice} className="field check">
              <label>
                <input type="radio" name={f.id} checked={f.decided === o.choice} onChange={() => onDecide(f.id, o.choice)} />
                <span>{o.label}</span>
              </label>
            </div>
          ))}
        </fieldset>
      ))}
    </section>
  )
}
