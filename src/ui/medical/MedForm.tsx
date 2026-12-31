import {
  DEFAULT_TIER_NOTE, HOSPITAL_KIND_NAMES, HOSPITAL_KINDS, NO_RATEBOOK_TEXT, PATIENT_NAMES, PATIENT_RELATIONS, TIERS, TREATMENT_NAMES,
  TREATMENT_TYPES, validateMed, WARD_NAMES, wardOf, WARDS, type MedClaim, type RateBook,
} from '../../rules/medical'
import { CheckField, MoneyField, NumberField, SelectField, TextField } from '../fields'
import { OfficerDetails } from '../officer/OfficerDetails'
import { ItemRows } from './ItemRows'

interface Props { claim: MedClaim; onChange: (c: MedClaim) => void; showAll: boolean; book: RateBook; bookEmpty: boolean }

const opts = <T extends string>(xs: T[], names: Record<T, string>) => xs.map((x) => ({ value: x, label: names[x] }))
const TIER_NAMES = { I: 'Tier I', II: 'Tier II', III: 'Tier III' }

function whereOf(field: string): string {
  const [head, index] = field.split('.')
  switch (head) {
    case 'officer': case 'cghsCardNo': return 'Officer'
    case 'patient': return 'Patient'
    case 'treatment': return 'Treatment'
    case 'items': return index === undefined ? 'Bill items' : `Bill item ${Number(index) + 1}`
    default: return 'Other'
  }
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v === null || typeof v !== 'object' ? undefined : (v as Record<string, unknown>)[k]), obj)
}

export function MedForm({ claim, onChange, showAll, book, bookEmpty }: Props) {
  const errors = validateMed(claim, book)
  const set = (patch: Partial<MedClaim>) => onChange({ ...claim, ...patch })
  const err = (path: string): string | undefined => {
    const e = errors.find((x) => x.field === path)
    if (!e) return undefined
    const v = valueAt(claim, path)
    const touched = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== 0
    return showAll || touched ? e.message : undefined
  }
  const o = claim.officer
  const p = claim.patient
  const t = claim.treatment
  const patient = (patch: Partial<MedClaim['patient']>) => set({ patient: { ...p, ...patch } })
  const treat = (patch: Partial<MedClaim['treatment']>) => set({ treatment: { ...t, ...patch } })
  const entitled = o.basicPay > 0 ? wardOf(o.basicPay, t.admitted || claim.submittedOn) : null

  return (
    <form className="officer-form" onSubmit={(e) => e.preventDefault()} noValidate>
      {bookEmpty && <p role="note" className="banner">{NO_RATEBOOK_TEXT}</p>}
      {showAll && errors.length > 0 && (
        <div role="alert" className="error-box">
          <p>Please fix {errors.length === 1 ? 'this' : `these ${errors.length} things`} before the medical bill can be worked out:</p>
          <ul>{errors.map((e, i) => <li key={i}>{whereOf(e.field)}: {e.message}</li>)}</ul>
        </div>
      )}
      <section aria-labelledby="med-officer-h">
        <h3 id="med-officer-h">Officer</h3>
        <OfficerDetails officer={o} set={(x) => set({ officer: { ...o, ...x } })} err={err} />
        <div className="grid">
          <TextField label="CGHS card number" value={claim.cghsCardNo} onChange={(v) => set({ cghsCardNo: v })} error={err('cghsCardNo')} />
        </div>
        {entitled && <p className="hint">Entitled ward: {WARD_NAMES[entitled]} (from basic pay)</p>}
      </section>

      <section aria-labelledby="med-patient-h">
        <h3 id="med-patient-h">Patient</h3>
        <div className="grid">
          <SelectField label="Patient is" value={p.relation} options={opts(PATIENT_RELATIONS, PATIENT_NAMES)} onChange={(v) => patient({ relation: v as MedClaim['patient']['relation'] })} />
          <TextField label="Patient's name" value={p.name} onChange={(v) => patient({ name: v })} />
          <NumberField label="Age" value={p.age} onChange={(v) => patient({ age: v === undefined ? 0 : Math.floor(v) })} error={err('patient.age')} />
        </div>
        {['father', 'mother', 'other'].includes(p.relation) && (
          <CheckField label="Dependent on me (income within the limit)" checked={p.dependent} onChange={(v) => patient({ dependent: v })} />
        )}
      </section>

      <section aria-labelledby="med-treat-h">
        <h3 id="med-treat-h">Treatment</h3>
        <div className="grid">
          <SelectField label="Kind of treatment" value={t.type} options={opts(TREATMENT_TYPES, TREATMENT_NAMES)} onChange={(v) => treat({ type: v as MedClaim['treatment']['type'] })} />
          <TextField label="Hospital name" value={t.hospitalName} onChange={(v) => treat({ hospitalName: v })} error={err('treatment.hospitalName')} />
          <TextField label="Hospital city" value={t.hospitalCity} onChange={(v) => treat({ hospitalCity: v })} error={err('treatment.hospitalCity')} />
          <SelectField label="City type of the hospital" value={t.tier} options={opts(TIERS, TIER_NAMES)} onChange={(v) => treat({ tier: v as MedClaim['treatment']['tier'] })} hint={DEFAULT_TIER_NOTE} />
          <SelectField label="Hospital type" value={t.hospitalKind} options={opts(HOSPITAL_KINDS, HOSPITAL_KIND_NAMES)} onChange={(v) => treat({ hospitalKind: v as MedClaim['treatment']['hospitalKind'] })} />
          {t.type !== 'opd' && (
            <>
              <SelectField label="Ward taken" value={t.wardTaken} options={opts(WARDS, WARD_NAMES)} onChange={(v) => treat({ wardTaken: v as MedClaim['treatment']['wardTaken'] })} />
              <TextField label="Date of admission" type="date" value={t.admitted} onChange={(v) => treat({ admitted: v })} error={err('treatment.admitted')} />
              <TextField label="Date of discharge" type="date" value={t.discharged} onChange={(v) => treat({ discharged: v })} error={err('treatment.discharged')} />
            </>
          )}
          {t.type === 'referral' && <TextField label="CGHS referral number" value={t.referralNo} onChange={(v) => treat({ referralNo: v })} />}
        </div>
        <CheckField label="Hospital is on the CGHS list" checked={t.empanelled} onChange={(v) => treat({ empanelled: v })} />
        {t.type === 'emergency' && <CheckField label="Hospital gave an emergency certificate" checked={t.emergencyCertificate} onChange={(v) => treat({ emergencyCertificate: v })} />}
        <div className="grid">
          <TextField label="Illness or treatment (short; kept only on this computer and on the printed form)" value={t.diagnosis} onChange={(v) => treat({ diagnosis: v })} />
        </div>
      </section>

      <ItemRows claim={claim} set={set} err={err} book={book} />

      <section aria-labelledby="med-other-h">
        <h3 id="med-other-h">Other</h3>
        <div className="grid">
          <MoneyField label="Medical advance taken (Rs)" value={claim.advance} onChange={(v) => set({ advance: v })} error={err('advance')} />
          <TextField label="Date of submitting the claim" type="date" value={claim.submittedOn} onChange={(v) => set({ submittedOn: v })} error={err('submittedOn')} />
        </div>
      </section>
    </form>
  )
}
