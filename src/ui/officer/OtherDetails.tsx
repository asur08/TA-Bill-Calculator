import type { Claim } from '../../rules'
import { CheckField, MoneyField, NumberField, TextField } from '../fields'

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
      <TextField label="Purpose of the journey" hint="Printed in the bill against each journey." value={o.purpose ?? ''} onChange={(v) => up({ purpose: v })} />
      <CheckField
        label="Local journey: the duty place is inside the city or town limits of the office"
        hint="For example, office at Kaloor and duty at Aluva. No hotel is paid and food is paid at half rate. If the duty place is within 8 km of the office, no daily allowance is paid."
        checked={!!o.localJourney}
        onChange={(v) => (v ? up({ localJourney: true }) : up({ localJourney: false, localDutyKm: undefined }))}
      />
      {o.localJourney && (
        <NumberField
          label="Distance from the office to the duty place (km)"
          value={o.localDutyKm}
          onChange={(v) => up({ localDutyKm: v })}
          error={err('other.localDutyKm')}
        />
      )}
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
