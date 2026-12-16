import type { Claim } from '../../rules'
import { CheckField, MoneyField, TextField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
  err: (path: string) => string | undefined
}

export function OtherDetails({ claim, set, err }: Props) {
  const o = claim.other
  const up = (patch: Partial<Claim['other']>) => set({ other: { ...o, ...patch } })
  return (
    <section aria-labelledby="other-h">
      <h3 id="other-h">Other items</h3>
      <CheckField
        label="Free meals and stay were provided"
        hint="Tick only if both were free. If only the stay was free, leave this unticked and add no hotel stay. If only meals were free, leave it unticked and tell the accounts section: this calculator cannot reduce the food allowance for that."
        checked={o.freeMealsAndStay}
        onChange={(v) => up({ freeMealsAndStay: v })}
      />
      <div className="grid">
        <MoneyField label="Advance taken (Rs)" value={o.advance} onChange={(v) => up({ advance: v })} error={err('other.advance')} />
        <TextField required label="Date of submitting the claim" type="date" value={claim.submittedOn} onChange={(v) => set({ submittedOn: v })} error={err('submittedOn')} />
      </div>
      <CheckField label="Leave was combined with the tour" checked={o.leaveCombined} onChange={(v) => up({ leaveCombined: v })} />
      <CheckField label="Officer is on training" checked={o.onTraining} onChange={(v) => up({ onTraining: v })} />
    </section>
  )
}
