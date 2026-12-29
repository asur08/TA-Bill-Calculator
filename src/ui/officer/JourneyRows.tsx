import {
  AIR_CLASSES, CLASS_NAMES, fareOf, formatRupees, journeyInputs, teamDiffs, looksLikePlace, ROAD_KINDS, samePlace, TRAIN_CLASSES,
  type Claim, type Journey, type Mode,
} from '../../rules'
import { newRowId } from '../claimFactory'
import { useId } from 'react'
import { CheckField, MoneyField, NumberField, SelectField, TextField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
  err: (path: string) => string | undefined
}

const MODES: { value: Mode; label: string }[] = [
  { value: 'air', label: 'Air' },
  { value: 'train', label: 'Train' },
  { value: 'road', label: 'Road' },
]
const DEFAULT_CLASS: Record<Mode, Journey['travelClass']> = { air: 'economy', train: '2AC', road: 'ownCar' }

function classOptions(j: Journey): { value: string; label: string }[] {
  const list: string[] =
    j.mode === 'air' ? AIR_CLASSES
    : j.mode === 'train' ? TRAIN_CLASSES.filter((c) => c !== 'EC' || j.trainType === 'premium')
    : ROAD_KINDS
  const options = list.map((c) => ({ value: c, label: CLASS_NAMES[c] ?? c }))
  // A journey from a team link comes without a class: each officer chooses their own.
  return j.travelClass === '' ? [{ value: '', label: 'Choose your class' }, ...options] : options
}

const ENTITLED_FARE: Record<'higher' | 'l5air' | 'rail', string> = {
  higher: 'Fare of the entitled class (Rs)',
  l5air: 'Fare of the entitled train class: First Class, AC-III or Chair Car (Rs)',
  rail: 'Train fare of the entitled class (Rs)',
}

export function JourneyRows({ claim, set, err }: Props) {
  const diffs = teamDiffs(claim)
  const level = claim.officer.payLevel
  const hq = claim.officer.headquarters
  const placesId = useId()
  // Headquarters first, then every place already typed, each once: picking from the list avoids spelling slips.
  const places = [hq, ...claim.journeys.flatMap((x) => [x.from, x.to])]
    .map((p) => p.trim())
    .filter((p, i, all) => p !== '' && all.findIndex((q) => samePlace(q, p)) === i)
  const hqNote = (place: string) =>
    looksLikePlace(place, hq) ? `This looks like headquarters but is written differently. If it is headquarters, write "${hq.trim()}" exactly.` : undefined
  const replace = (i: number, j: Journey) => set({ journeys: claim.journeys.map((x, k) => (k === i ? j : x)) })

  const add = () => {
    const last = claim.journeys[claim.journeys.length - 1]
    const j: Journey = {
      id: newRowId('j'), from: last ? last.to : claim.officer.headquarters, to: '', mode: 'train', travelClass: DEFAULT_CLASS.train,
      trainType: 'regular', departure: '', arrival: '', farePaid: 0, ticketNo: '',
    }
    set({ journeys: [...claim.journeys, j] })
  }

  return (
    <section aria-labelledby="journeys-h">
      <h3 id="journeys-h">Journeys</h3>
      {err('journeys') && <p className="error">{err('journeys')}</p>}
      {claim.journeys.map((j, i) => {
        const at = (f: string) => `journeys.${i}.${f}`
        const up = (patch: Partial<Journey>) => replace(i, { ...j, ...patch })
        const need = journeyInputs(j, level)
        const mileageKind = j.mode === 'road' && ['ownCar', 'taxi', 'auto', 'ownTwoWheeler'].includes(j.travelClass)
        const busKind = j.mode === 'road' && (j.travelClass === 'bus' || j.travelClass === 'acBus')
        const canBeLocal = j.mode === 'road' && j.travelClass !== 'deptVehicle'

        const changeMode = (mode: Mode) => {
          const { local: _l, localKm: _k, reportingTime: _r, bookingAgent: _a, boardingPassAttached: _b, entitledClassFare: _c, airPermission: _d, km: _e, notifiedRatePerKm: _f, trainType: _g, railConnected: _h, ...rest } = j
          replace(i, { ...rest, mode, travelClass: DEFAULT_CLASS[mode], ...(mode === 'train' ? { trainType: 'regular' as const } : {}) })
        }
        const togglePremium = (premium: boolean) =>
          up({ trainType: premium ? 'premium' : 'regular', ...(!premium && j.travelClass === 'EC' ? { travelClass: DEFAULT_CLASS.train } : {}) })

        return (
          <fieldset key={j.id} className="card">
            <legend>Journey {i + 1}</legend>
            {diffs.journeys[j.id] && <p className="badge">{diffs.journeys[j.id] === 'added' ? 'not in team trip' : 'differs from team trip'}</p>}
            <div className="grid">
              <TextField required label="From" list={placesId} value={j.from} onChange={(v) => up({ from: v })} error={err(at('from'))} hint={hqNote(j.from)} />
              <TextField required label="To" list={placesId} value={j.to} onChange={(v) => up({ to: v })} error={err(at('to'))} hint={hqNote(j.to)} />
              <SelectField label="Mode of travel" value={j.mode} onChange={(v) => changeMode(v as Mode)} options={MODES} />
              <SelectField
                label={j.mode === 'road' ? 'Kind of road travel' : 'Class travelled'}
                value={j.travelClass}
                onChange={(v) => up({ travelClass: v as Journey['travelClass'], ...(v === 'deptVehicle' ? { local: undefined, localKm: undefined } : {}) })}
                options={classOptions(j)}
                error={err(at('travelClass'))}
              />
            </div>
            {j.mode === 'train' && (
              <CheckField label="Premium train (Shatabdi, Rajdhani, Duronto, Premium, Suvidha)" checked={j.trainType === 'premium'} onChange={togglePremium} />
            )}
            <div className="grid">
              <TextField required label="Scheduled departure" type="datetime-local" value={j.departure} onChange={(v) => up({ departure: v })} error={err(at('departure'))} />
              <TextField
                required
                label="Scheduled arrival"
                type="datetime-local"
                value={j.arrival}
                onChange={(v) => up({ arrival: v })}
                error={err(at('arrival'))}
                hint={j.mode === 'air' ? 'The scheduled landing time. If the flight landed more than 15 minutes late, enter the actual landing time.' : undefined}
              />
              {!j.groupTicket && <MoneyField
                label="Fare paid (Rs)"
                value={j.farePaid}
                onChange={(v) => up({ farePaid: v })}
                error={err(at('farePaid'))}
                hint={
                  mileageKind ? 'Not needed for own car, auto or two-wheeler: these are paid by km.'
                  : j.travelClass === 'deptVehicle' ? 'Nothing is paid for a journey in a department vehicle: leave this blank.'
                  : undefined
                }
              />}
              <TextField label="Ticket or PNR number" value={j.ticketNo} onChange={(v) => up({ ticketNo: v })} />
            </div>

            {j.travelClass !== 'deptVehicle' && !mileageKind && (
              <CheckField
                label="One ticket for the whole team"
                hint="One ticket (one PNR) bought for several officers. Each officer claims an equal share."
                checked={!!j.groupTicket}
                onChange={(v) => up({ groupTicket: v ? { total: 0, officers: claim.team?.size ?? 2 } : undefined })}
              />
            )}
            {j.groupTicket && (
              <div className="grid">
                <MoneyField
                  label="Total fare of the team ticket (Rs)"
                  value={j.groupTicket.total}
                  onChange={(v) => up({ groupTicket: { ...j.groupTicket!, total: v } })}
                  error={err(at('groupTicket.total'))}
                />
                <NumberField
                  label="Officers on the ticket"
                  value={j.groupTicket.officers}
                  onChange={(v) => up({ groupTicket: { ...j.groupTicket!, officers: v ?? 0 } })}
                  error={err(at('groupTicket.officers'))}
                />
                {j.groupTicket.officers >= 2 && (
                  <p className="share">Your share: {formatRupees(fareOf(j))} (1/{j.groupTicket.officers} of the ticket)</p>
                )}
              </div>
            )}

            {j.mode === 'air' && (
              <div className="grid">
                <TextField
                  label="Reporting time (from the ticket)"
                  type="datetime-local"
                  hint="Time away is counted from this time, not from take-off."
                  value={j.reportingTime ?? ''}
                  onChange={(v) => up({ reportingTime: v === '' ? undefined : v })}
                  error={err(at('reportingTime'))}
                />
                <TextField label="Booked through (agent)" hint="Balmer Lawrie, Ashok Travels or IRCTC" value={j.bookingAgent ?? ''} onChange={(v) => up({ bookingAgent: v })} />
                <CheckField label="Boarding pass attached" checked={!!j.boardingPassAttached} onChange={(v) => up({ boardingPassAttached: v })} />
              </div>
            )}

            {need.askAirPermission && (
              <SelectField
                label="Was the flight allowed in advance by the competent authority?"
                value={j.airPermission ?? ''}
                onChange={(v) => up({ airPermission: v === '' ? undefined : (v as 'yes' | 'no') })}
                options={[{ value: '', label: 'Not answered' }, { value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]}
              />
            )}

            {!mileageKind && (
              <NumberField
                label="Distance (km)"
                hint="PFMS asks for the distance of each journey. It is not used to work out the bill."
                value={j.km}
                onChange={(v) => up({ km: v })}
                error={err(at('km'))}
              />
            )}

            {mileageKind && (
              <div className="grid">
                <NumberField label="Km run" value={j.km} onChange={(v) => up({ km: v })} error={err(at('km'))} />
                <MoneyField
                  label="State-notified rate per km (Rs, if any)"
                  hint="Leave blank to use the standard rate."
                  value={j.notifiedRatePerKm ?? 0}
                  onChange={(v) => up({ notifiedRatePerKm: v === 0 ? undefined : v })}
                />
              </div>
            )}

            {canBeLocal && (
              <>
                <CheckField
                  label="Local journey: inside the city or town limits of the office"
                  hint="For example, office at Kaloor and duty at Aluva. Tick each leg that is local (going and coming back). Food is paid at half rate and no hotel is paid. If the duty place is within 8 km of the office, no daily allowance is paid. Other journeys of the same claim are not affected."
                  checked={!!j.local}
                  onChange={(v) => (v ? up({ local: true }) : up({ local: false, localKm: undefined }))}
                />
                {j.local && (
                  <NumberField
                    label="Distance from the office to the duty place (km)"
                    value={j.localKm}
                    onChange={(v) => up({ localKm: v })}
                    error={err(at('localKm'))}
                  />
                )}
              </>
            )}

            {busKind && (
              <CheckField label="Between places connected by rail" checked={!!j.railConnected} onChange={(v) => up({ railConnected: v })} />
            )}

            {need.askEntitledFare && need.entitledFareFor && (
              <MoneyField
                label={ENTITLED_FARE[need.entitledFareFor]}
                hint="Attach a screenshot of this fare from the railway or booking website."
                value={j.entitledClassFare ?? 0}
                onChange={(v) => up({ entitledClassFare: v === 0 ? undefined : v })}
                error={err(at('entitledClassFare'))}
              />
            )}

            <button type="button" className="link-button" aria-label={`Remove journey ${i + 1}`} onClick={() => set({ journeys: claim.journeys.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <datalist id={placesId}>{places.map((p) => <option key={p} value={p} />)}</datalist>
      <button type="button" onClick={add}>Add journey</button>
    </section>
  )
}
