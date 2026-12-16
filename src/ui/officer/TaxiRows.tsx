import { EARLIEST_RATE_DATE, getDailyRates, isLocalDate, type Claim, type TaxiDay } from '../../rules'
import { newRowId } from '../claimFactory'
import { MoneyField, NumberField, TextField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
  err: (path: string) => string | undefined
}

export function TaxiRows({ claim, set, err }: Props) {
  const level = claim.officer.payLevel
  const add = () => {
    const t: TaxiDay = { id: newRowId('t'), date: '', amount: 0, vehicleNo: '' }
    set({ localTaxi: [...claim.localTaxi, t] })
  }
  return (
    <section aria-labelledby="taxi-h">
      <h3 id="taxi-h">Local taxi, per day</h3>
      {claim.localTaxi.map((t, i) => {
        const at = (f: string) => `localTaxi.${i}.${f}`
        const up = (patch: Partial<TaxiDay>) => set({ localTaxi: claim.localTaxi.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        const asksKm = getDailyRates(level, isLocalDate(t.date) && t.date >= EARLIEST_RATE_DATE ? t.date : EARLIEST_RATE_DATE).taxi.kind === 'kmCap'
        return (
          <fieldset key={t.id} className="card">
            <legend>Local taxi {i + 1}</legend>
            <div className="grid">
              <TextField required label="Taxi date" type="date" value={t.date} onChange={(v) => up({ date: v })} error={err(at('date'))} />
              <MoneyField label="Taxi amount (Rs)" value={t.amount} onChange={(v) => up({ amount: v })} error={err(at('amount'))} />
              <TextField label="Vehicle number" value={t.vehicleNo} onChange={(v) => up({ vehicleNo: v })} />
              {asksKm && <NumberField label="Km run in the city" hint="Levels 12 and 13: up to 50 km a day." value={t.km} onChange={(v) => up({ km: v })} error={err(at('km'))} />}
            </div>
            <button type="button" className="link-button" aria-label={`Remove local taxi ${i + 1}`} onClick={() => set({ localTaxi: claim.localTaxi.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <button type="button" onClick={add}>Add local taxi day</button>
    </section>
  )
}
