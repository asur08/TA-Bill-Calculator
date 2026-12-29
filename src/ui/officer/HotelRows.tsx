import { formatRupees, officersInRoom, splitShare, teamDiffs, type Claim, type HotelStay } from '../../rules'
import { newRowId } from '../claimFactory'
import { CheckField, MoneyField, NumberField, TextField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
  err: (path: string) => string | undefined
}

export function HotelRows({ claim, set, err }: Props) {
  const team = claim.team
  const diffs = teamDiffs(claim)
  const add = () => {
    const s: HotelStay = {
      id: newRowId('h'), checkIn: '', checkOut: '', amountPaid: 0, hotelName: '', city: '', billAttached: false,
      ...(team ? { seats: [team.seat] } : {}),
    }
    set({ hotelStays: [...claim.hotelStays, s] })
  }
  return (
    <section aria-labelledby="hotels-h">
      <h3 id="hotels-h">Hotel stays</h3>
      {claim.hotelStays.map((s, i) => {
        const at = (f: string) => `hotelStays.${i}.${f}`
        const up = (patch: Partial<HotelStay>) => set({ hotelStays: claim.hotelStays.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        return (
          <fieldset key={s.id} className="card">
            <legend>Hotel stay {i + 1}</legend>
            {diffs.hotels[s.id] && <p className="badge">{diffs.hotels[s.id] === 'added' ? 'not in team trip' : 'differs from team trip'}</p>}
            <div className="grid">
              <TextField required label="Check-in date" type="date" value={s.checkIn} onChange={(v) => up({ checkIn: v })} error={err(at('checkIn'))} />
              <TextField required label="Check-out date" type="date" value={s.checkOut} onChange={(v) => up({ checkOut: v })} error={err(at('checkOut'))} />
              <TextField required label="Hotel name" value={s.hotelName} onChange={(v) => up({ hotelName: v })} error={err(at('hotelName'))} />
              <TextField required label="City" value={s.city} onChange={(v) => up({ city: v })} error={err(at('city'))} />
              <MoneyField label="Room charge (without GST) (Rs)" value={s.amountPaid} onChange={(v) => up({ amountPaid: v })} error={err(at('amountPaid'))} />
              <MoneyField label="GST paid (Rs)" value={s.gstPaid ?? 0} onChange={(v) => up({ gstPaid: v === 0 ? undefined : v })} error={err(at('gstPaid'))} />
              <TextField label="Hotel bill number" value={s.billNo ?? ''} onChange={(v) => up({ billNo: v === '' ? undefined : v })} />
              <NumberField label="Adults on the bill" value={s.adultsOnBill} onChange={(v) => up({ adultsOnBill: v })} error={err(at('adultsOnBill'))} />
              {!team && (
                <NumberField
                  label="Officers sharing the room (blank if only you)"
                  value={s.roomOfficers}
                  onChange={(v) => up({ roomOfficers: v })}
                  error={err(at('roomOfficers'))}
                />
              )}
            </div>
            {team && (
              <fieldset className="seats">
                <legend>Officers in this room</legend>
                {Array.from({ length: team.size }, (_, k) => k + 1).map((n) => {
                  const seats = s.seats ?? [team.seat]
                  return (
                    <label key={n} className="seat">
                      <input
                        type="checkbox"
                        checked={seats.includes(n)}
                        disabled={n === team.seat}
                        onChange={(e) => up({ seats: (e.target.checked ? [...seats, n] : seats.filter((x) => x !== n)).sort((a, b) => a - b) })}
                      />
                      <span>Officer {n}{n === team.seat ? ' (you)' : ''}</span>
                    </label>
                  )
                })}
                {err(at('seats')) && <p className="error">{err(at('seats'))}</p>}
              </fieldset>
            )}
            {officersInRoom(s) > 1 && (
              <p className="share">Your share: {formatRupees(splitShare(s.amountPaid, officersInRoom(s)) + splitShare(s.gstPaid ?? 0, officersInRoom(s)))} (1/{officersInRoom(s)} of the bill)</p>
            )}
            <CheckField label="Hotel bill attached" checked={s.billAttached} onChange={(v) => up({ billAttached: v })} />
            <button type="button" className="link-button" aria-label={`Remove hotel stay ${i + 1}`} onClick={() => set({ hotelStays: claim.hotelStays.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <button type="button" onClick={add}>Add hotel stay</button>
    </section>
  )
}
