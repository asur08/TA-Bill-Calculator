import type { Claim, ValidationError } from '../../rules'
import { MoneyField, SelectField, TextField } from '../fields'
import { HotelRows } from './HotelRows'
import { JourneyRows } from './JourneyRows'
import { OtherDetails } from './OtherDetails'
import { TaxiRows } from './TaxiRows'

interface Props {
  claim: Claim
  onChange: (c: Claim) => void
  errors: ValidationError[]
  /** Show every error (after the officer asks for the bill); otherwise only errors on boxes that have something typed. */
  showAll?: boolean
}

const LEVELS = Array.from({ length: 18 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))

/** Where a problem is, in the words of the form: "Journey 2", "Hotel stay 1", "Officer"... */
function whereOf(field: string): string {
  const [head, index] = field.split('.')
  const n = Number(index) + 1
  switch (head) {
    case 'officer': return 'Officer'
    case 'journeys': return index === undefined ? 'Journeys' : `Journey ${n}`
    case 'hotelStays': return `Hotel stay ${n}`
    case 'localTaxi': return `Local taxi ${n}`
    default: return 'Other items'
  }
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v === null || typeof v !== 'object' ? undefined : (v as Record<string, unknown>)[k]), obj)
}

export function OfficerForm({ claim, onChange, errors, showAll = false }: Props) {
  const set = (patch: Partial<Claim>) => onChange({ ...claim, ...patch })
  const err = (path: string): string | undefined => {
    const e = errors.find((x) => x.field === path)
    if (!e) return undefined
    const v = valueAt(claim, path)
    const touched = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== 0
    return showAll || touched ? e.message : undefined
  }
  const o = claim.officer
  const up = (patch: Partial<Claim['officer']>) => set({ officer: { ...o, ...patch } })

  return (
    <form className="officer-form" onSubmit={(e) => e.preventDefault()} noValidate>
      {showAll && errors.length > 0 && (
        <div role="alert" className="error-box">
          <p>Please fix {errors.length === 1 ? 'this' : `these ${errors.length} things`} before the bill can be worked out:</p>
          <ul>{errors.map((e, i) => <li key={i}>{whereOf(e.field)}: {e.message}</li>)}</ul>
        </div>
      )}
      <section aria-labelledby="officer-h">
        <h3 id="officer-h">Officer</h3>
        <div className="grid">
          <TextField required label="Name" value={o.name} onChange={(v) => up({ name: v })} error={err('officer.name')} autoComplete="name" />
          <TextField required label="Designation" value={o.designation} onChange={(v) => up({ designation: v })} error={err('officer.designation')} />
          <TextField label="Employee ID (optional)" value={o.employeeId} onChange={(v) => up({ employeeId: v })} error={err('officer.employeeId')} />
          <SelectField label="Pay level" value={String(o.payLevel)} onChange={(v) => up({ payLevel: Number(v) })} options={LEVELS} error={err('officer.payLevel')} />
          <MoneyField label="Basic pay (Rs)" value={o.basicPay} onChange={(v) => up({ basicPay: v })} error={err('officer.basicPay')} />
          <TextField required label="Headquarters" value={o.headquarters} onChange={(v) => up({ headquarters: v })} error={err('officer.headquarters')} />
        </div>
      </section>
      <JourneyRows claim={claim} set={set} err={err} />
      <HotelRows claim={claim} set={set} err={err} />
      <TaxiRows claim={claim} set={set} err={err} />
      <OtherDetails claim={claim} set={set} err={err} />
    </form>
  )
}
