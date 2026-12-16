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
      <section aria-labelledby="officer-h">
        <h3 id="officer-h">Officer</h3>
        <div className="grid">
          <TextField label="Name" value={o.name} onChange={(v) => up({ name: v })} error={err('officer.name')} autoComplete="name" />
          <TextField label="Designation" value={o.designation} onChange={(v) => up({ designation: v })} error={err('officer.designation')} />
          <TextField label="Employee ID" value={o.employeeId} onChange={(v) => up({ employeeId: v })} error={err('officer.employeeId')} />
          <SelectField label="Pay level" value={String(o.payLevel)} onChange={(v) => up({ payLevel: Number(v) })} options={LEVELS} error={err('officer.payLevel')} />
          <MoneyField label="Basic pay (Rs)" value={o.basicPay} onChange={(v) => up({ basicPay: v })} error={err('officer.basicPay')} />
          <TextField label="Headquarters" value={o.headquarters} onChange={(v) => up({ headquarters: v })} error={err('officer.headquarters')} />
        </div>
      </section>
      <JourneyRows claim={claim} set={set} err={err} />
      <HotelRows claim={claim} set={set} err={err} />
      <TaxiRows claim={claim} set={set} err={err} />
      <OtherDetails claim={claim} set={set} err={err} />
    </form>
  )
}
