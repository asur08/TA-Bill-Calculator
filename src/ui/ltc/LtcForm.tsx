import { blockLabel, blockOf, LTC_TYPE_NAMES, validateLtc, type LtcClaim, type LtcType } from '../../rules/ltc'
import { CheckField, MoneyField, NumberField, SelectField, TextField } from '../fields'
import { OfficerDetails } from '../officer/OfficerDetails'
import { FamilyRows } from './FamilyRows'
import { LtcJourneyRows } from './LtcJourneyRows'

interface Props { claim: LtcClaim; onChange: (c: LtcClaim) => void; showAll: boolean }

const TYPES = (Object.keys(LTC_TYPE_NAMES) as LtcType[]).map((t) => ({ value: t, label: LTC_TYPE_NAMES[t] }))

function whereOf(field: string): string {
  const [head, index] = field.split('.')
  const n = Number(index) + 1
  switch (head) {
    case 'officer': return 'Officer'
    case 'members': return index === undefined ? 'Who travelled' : `Family member ${n}`
    case 'journeys': return index === undefined ? 'Journeys' : `Journey ${n}`
    case 'earlier': return 'LTCs already used'
    case 'homeTown': case 'destination': case 'leave': case 'joinedOn': return 'LTC details'
    default: return 'Other'
  }
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v === null || typeof v !== 'object' ? undefined : (v as Record<string, unknown>)[k]), obj)
}

/** The LTC claim form. Errors show on a box once something is typed in it, or all of them after "Work out the LTC bill". */
export function LtcForm({ claim, onChange, showAll }: Props) {
  const errors = validateLtc(claim)
  const set = (patch: Partial<LtcClaim>) => onChange({ ...claim, ...patch })
  const err = (path: string): string | undefined => {
    const e = errors.find((x) => x.field === path)
    if (!e) return undefined
    const v = valueAt(claim, path)
    const touched = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== 0
    return showAll || touched ? e.message : undefined
  }
  const o = claim.officer
  const first = claim.journeys.map((j) => j.departure.slice(0, 10)).filter(Boolean).sort()[0]
  const block = first && first >= '2014' ? blockOf(first) : null
  const earlier = (patch: Partial<LtcClaim['earlier']>) => set({ earlier: { ...claim.earlier, ...patch } })
  const leave = (patch: Partial<LtcClaim['leave']>) => set({ leave: { ...claim.leave, ...patch } })
  const count = (v: number | undefined) => (v === undefined ? 0 : Math.floor(v))

  return (
    <form className="officer-form" onSubmit={(e) => e.preventDefault()} noValidate>
      {showAll && errors.length > 0 && (
        <div role="alert" className="error-box">
          <p>Please fix {errors.length === 1 ? 'this' : `these ${errors.length} things`} before the LTC bill can be worked out:</p>
          <ul>{errors.map((e, i) => <li key={i}>{whereOf(e.field)}: {e.message}</li>)}</ul>
        </div>
      )}
      <section aria-labelledby="ltc-officer-h">
        <h3 id="ltc-officer-h">Officer</h3>
        <OfficerDetails officer={o} set={(p) => set({ officer: { ...o, ...p } })} err={err} />
      </section>

      <section aria-labelledby="ltc-details-h">
        <h3 id="ltc-details-h">LTC details</h3>
        <div className="grid">
          <SelectField label="Type of LTC" value={claim.ltcType} options={TYPES} onChange={(v) => set({ ltcType: v as LtcType })} />
          <TextField label="Declared home town" value={claim.homeTown} onChange={(v) => set({ homeTown: v })} error={err('homeTown')} />
          {claim.ltcType !== 'homeTown' && <TextField label="Place visited" value={claim.destination} onChange={(v) => set({ destination: v })} error={err('destination')} />}
          <TextField label="Date of joining Government service (for the extra LTCs of new entrants)" type="date" value={claim.joinedOn} onChange={(v) => set({ joinedOn: v })} error={err('joinedOn')} />
          <TextField label="Leave from" type="date" value={claim.leave.from} onChange={(v) => leave({ from: v })} error={err('leave')} />
          <TextField label="Leave to" type="date" value={claim.leave.to} onChange={(v) => leave({ to: v })} />
          <TextField label="Kind of leave" value={claim.leave.kind} onChange={(v) => leave({ kind: v })} />
        </div>
        <CheckField label="This LTC is for the previous block (carried over)" checked={claim.carriedOver} onChange={(v) => set({ carriedOver: v })} />
        {block && <p className="hint">{claim.carriedOver ? `Counts against the block before ${blockLabel(block)} (carried over)` : `Block ${blockLabel(block)}, ${block.half === 1 ? 'first' : 'second'} half`}</p>}
      </section>

      <section aria-labelledby="ltc-earlier-h">
        <h3 id="ltc-earlier-h">LTCs already used in this block</h3>
        <p className="hint">From your service book. The office will check.</p>
        <div className="grid">
          <NumberField label="Home town LTCs already used" value={claim.earlier.homeTown} onChange={(v) => earlier({ homeTown: count(v) })} error={err('earlier')} />
          <NumberField label="Anywhere-in-India LTCs already used" value={claim.earlier.allIndia} onChange={(v) => earlier({ allIndia: count(v) })} />
        </div>
        <CheckField label="A home town LTC was already used in this half of the block" checked={claim.earlier.homeTownThisHalf} onChange={(v) => earlier({ homeTownThisHalf: v })} />
      </section>

      <FamilyRows claim={claim} set={set} err={err} />
      <LtcJourneyRows claim={claim} set={set} err={err} />

      <section aria-labelledby="ltc-encash-h">
        <h3 id="ltc-encash-h">Leave encashment</h3>
        <CheckField label="Encash 10 days of earned leave with this LTC" checked={claim.encash} onChange={(v) => set({ encash: v })} />
        <div className="grid">
          <NumberField label="Days of leave encashed with LTC before (whole career)" value={claim.earlier.encashedDays} onChange={(v) => earlier({ encashedDays: count(v) })} error={err('earlier.encashedDays')} />
        </div>
      </section>

      <section aria-labelledby="ltc-other-h">
        <h3 id="ltc-other-h">Other</h3>
        <CheckField label="My spouse is also a Government servant" checked={claim.spouseGovtServant} onChange={(v) => set({ spouseGovtServant: v })} />
        <div className="grid">
          <MoneyField label="LTC advance taken (Rs)" value={claim.advance} onChange={(v) => set({ advance: v })} error={err('advance')} />
          {claim.advance > 0 && <TextField label="Date the advance was drawn" type="date" value={claim.advanceDrawnOn} onChange={(v) => set({ advanceDrawnOn: v })} error={err('advanceDrawnOn')} />}
          <TextField label="Date of submitting the claim" type="date" value={claim.submittedOn} onChange={(v) => set({ submittedOn: v })} error={err('submittedOn')} />
        </div>
      </section>
    </form>
  )
}
