import type { KindFlag } from '../../rules/kinds/common'
import type { Decision } from '../../rules/types'

/** One choice per flagged item (the checker's call). The figures are worked out again with each choice. */
export function KindDecisions({ flags, onDecide }: { flags: KindFlag[]; onDecide: (flagId: string, choice: Decision) => void }) {
  return (
    <>
      {flags.map((f) => (
        <fieldset key={f.id} className="card">
          <legend>{f.question}</legend>
          <p className="rule">{f.rule}</p>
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
    </>
  )
}
