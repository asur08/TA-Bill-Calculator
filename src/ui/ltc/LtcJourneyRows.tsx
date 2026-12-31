import { CLASS_NAMES } from '../../rules'
import { AIR_CLASSES, TRAIN_CLASSES } from '../../rules/types'
import {
  BOOKING_CHANNELS, LTC_ROAD_KINDS, ltcEntitlement, needsEntitledFare, RELATION_NAMES, type LtcClaim, type LtcJourney, type LtcMode,
} from '../../rules/ltc'
import { newRowId } from '../claimFactory'
import { CheckField, MoneyField, SelectField, TextField } from '../fields'

interface Props { claim: LtcClaim; set: (patch: Partial<LtcClaim>) => void; err: (path: string) => string | undefined }

const MODES = [{ value: 'train', label: 'Train' }, { value: 'air', label: 'Air' }, { value: 'road', label: 'Road' }]
const CLASSES: Record<LtcMode, readonly string[]> = { air: AIR_CLASSES, train: TRAIN_CLASSES, road: LTC_ROAD_KINDS }
const CHANNEL_NAMES: Record<string, string> = { airline: 'The airline directly', other: 'Someone else' }
const nameOf = (c: string) => CLASS_NAMES[c] ?? c

/** What the "entitled class fare" box is asking for, in words. */
function entitledHint(j: LtcJourney, level: number): string {
  if (j.mode === 'road') return 'Fare by bus or train in your entitled class for the same people (own car or taxi is paid up to this)'
  const ent = ltcEntitlement(level, j.departure ? j.departure.slice(0, 10) : '9999-12-31')
  if (j.mode === 'air' && ent.airMax === null) return `${nameOf(j.premiumTrain ? ent.premiumTrainMax : ent.trainMax)} train fare for the same people (Level ${level} may not fly on LTC)`
  if (j.mode === 'air') return `${nameOf(ent.airMax!)} air fare for the same people`
  return `${nameOf(j.premiumTrain ? ent.premiumTrainMax : ent.trainMax)} train fare for the same people`
}

export function LtcJourneyRows({ claim, set, err }: Props) {
  const everyone = claim.members.map((m) => m.id)
  const blank = (): LtcJourney => ({
    id: newRowId('j'), from: claim.officer.headquarters, to: claim.ltcType === 'homeTown' ? claim.homeTown : claim.destination,
    mode: 'train', travelClass: '', premiumTrain: false, departure: '', memberIds: everyone, fare: 0, ticketNo: '',
    bookingChannel: 'IRCTC', specialSector: false,
  })
  const last = claim.journeys.at(-1)
  /** The way back: places swapped, same people and class; date, ticket and fares left blank (a return fare is rarely the same). */
  const addReturn = () => last && set({ journeys: [...claim.journeys, { ...last, id: newRowId('j'), from: last.to, to: last.from, departure: '', ticketNo: '', fare: 0, entitledClassFare: undefined }] })
  const level = claim.officer.payLevel

  return (
    <section aria-labelledby="ltc-journeys-h">
      <h3 id="ltc-journeys-h">Journeys</h3>
      {err('journeys') && <p className="error">{err('journeys')}</p>}
      {claim.journeys.map((j, i) => {
        const at = (f: string) => `journeys.${i}.${f}`
        const up = (patch: Partial<LtcJourney>) => set({ journeys: claim.journeys.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        const classOptions = [{ value: '', label: 'Choose…' }, ...CLASSES[j.mode].map((c) => ({ value: c, label: nameOf(c) }))]
        const showEntitled = needsEntitledFare(j, level, claim.ltcType)
        return (
          <fieldset key={j.id} className="card">
            <legend>Journey {i + 1}</legend>
            <div className="grid">
              <TextField required label="From" value={j.from} onChange={(v) => up({ from: v })} error={err(at('from'))} />
              <TextField required label="To" value={j.to} onChange={(v) => up({ to: v })} error={err(at('to'))} />
              <SelectField label="Mode of travel" value={j.mode} options={MODES}
                onChange={(v) => up({ mode: v as LtcMode, travelClass: '', bookingChannel: v === 'train' ? 'IRCTC' : 'airline', premiumTrain: false, specialSector: false })} />
              <SelectField label="Class travelled" value={j.travelClass} options={classOptions} onChange={(v) => up({ travelClass: v as LtcJourney['travelClass'] })} error={err(at('travelClass'))} />
              <TextField required label="Date and time of departure" type="datetime-local" value={j.departure} onChange={(v) => up({ departure: v })} error={err(at('departure'))} />
              <MoneyField label="Fare paid for these people (Rs)" value={j.fare} onChange={(v) => up({ fare: v })} error={err(at('fare'))} />
              <TextField label="Ticket or PNR number" value={j.ticketNo} onChange={(v) => up({ ticketNo: v })} />
              {j.mode === 'air' && (
                <SelectField label="Booked through" value={j.bookingChannel} options={BOOKING_CHANNELS.map((b) => ({ value: b, label: CHANNEL_NAMES[b] ?? b }))}
                  onChange={(v) => up({ bookingChannel: v as LtcJourney['bookingChannel'] })} />
              )}
              {showEntitled && (
                <MoneyField label="Fare of your entitled class for the same journey (Rs)" value={j.entitledClassFare ?? 0}
                  onChange={(v) => up({ entitledClassFare: v === 0 ? undefined : v })} hint={entitledHint(j, level)} error={err(at('entitledClassFare'))} />
              )}
            </div>
            {j.mode === 'train' && (
              <CheckField label="Premium train (Rajdhani, Shatabdi, Duronto, Vande Bharat)" checked={j.premiumTrain} onChange={(v) => up({ premiumTrain: v })} />
            )}
            {j.mode === 'air' && claim.ltcType === 'specialRegion' && (
              <CheckField label="Flight on a special LTC sector" checked={j.specialSector} onChange={(v) => up({ specialSector: v })}
                hint="Kolkata, Guwahati or Bagdogra to the North East; Delhi or Amritsar to J&K and Ladakh; Kolkata, Chennai or Visakhapatnam to Port Blair" />
            )}
            <fieldset className="seats" aria-label="Who travelled on this ticket">
              <legend>Who travelled on this ticket</legend>
              {claim.members.map((m) => (
                <label key={m.id} className="seat">
                  <input type="checkbox" checked={j.memberIds.includes(m.id)}
                    onChange={(e) => up({ memberIds: e.target.checked ? everyone.filter((x) => x === m.id || j.memberIds.includes(x)) : j.memberIds.filter((x) => x !== m.id) })} />
                  {' '}{m.name.trim() || `Family member ${claim.members.indexOf(m) + 1}`} ({RELATION_NAMES[m.relation]})
                </label>
              ))}
              {err(at('memberIds')) && <p className="error">{err(at('memberIds'))}</p>}
            </fieldset>
            <button type="button" className="link-button" aria-label={`Remove journey ${i + 1}`} onClick={() => set({ journeys: claim.journeys.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <div className="toolbar">
        <button type="button" onClick={() => set({ journeys: [...claim.journeys, blank()] })}>Add journey</button>
        {last && <button type="button" onClick={addReturn}>Add return journey</button>}
      </div>
    </section>
  )
}
