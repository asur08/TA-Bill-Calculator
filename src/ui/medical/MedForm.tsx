import { formatRupees } from '../../rules'
import {
  availableCities, CGHS_CITIES, isNotListed, CITY_NOT_LOADED, entitledWard, HOSPITAL_TYPE_NAMES, HOSPITAL_TYPES, listOn, RELATION_NAMES, RELATIONS,
  SCHEME_NAMES, validateMed, WARD_NAMES, WARDS, wardBandOn, type MedClaim, type RateBook,
} from '../../rules/medical'
import { SelectField, MoneyField, TextField } from '../fields'
import { OfficerDetails } from '../officer/OfficerDetails'
import { ItemRows } from './ItemRows'
import { rateListDateFor } from './medFactory'

interface Props { claim: MedClaim; onChange: (c: MedClaim) => void; showAll: boolean; book: RateBook }

const opts = <T extends string>(xs: readonly T[], names: Record<T, string>) => xs.map((x) => ({ value: x, label: names[x] }))
const OTHER_CITY = '__other__'

function whereOf(field: string): string {
  const [head, index] = field.split('.')
  if (head === 'officer' || head === 'cardNo') return 'Officer'
  if (head === 'items') return index === undefined ? 'Bill items' : `Bill item ${Number(index) + 1}`
  if (['advance', 'submittedOn'].includes(head)) return 'Other'
  return 'Treatment'
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v === null || typeof v !== 'object' ? undefined : (v as Record<string, unknown>)[k]), obj)
}

export function MedForm({ claim, onChange, showAll, book }: Props) {
  const list = listOn(book, claim.rateListDate)
  const errors = validateMed(claim, book, CGHS_CITIES)
  const set = (patch: Partial<MedClaim>) => {
    const next = { ...claim, ...patch }
    // The rate list follows the first date of the claim, until the claim is saved as a file.
    next.rateListDate = rateListDateFor(book, next.visit === 'opd' ? next.opdDate : next.admitted)
    onChange(next)
  }
  const err = (path: string): string | undefined => {
    const e = errors.find((x) => x.field === path)
    if (!e) return undefined
    const v = valueAt(claim, path)
    const touched = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== '' && v !== 0
    return showAll || touched ? e.message : undefined
  }
  const cities = list ? availableCities(CGHS_CITIES, list) : []
  const cityKnown = cities.some((c) => c.name === claim.city)
  const cityValue = claim.city === '' ? '' : cityKnown ? claim.city : OTHER_CITY
  const first = (claim.visit === 'opd' ? claim.opdDate : claim.admitted) || claim.submittedOn || claim.createdOn
  const entitled = claim.officer.basicPay > 0 ? entitledWard(claim.officer.basicPay, first) : null
  const band = wardBandOn(first)
  const bandText = entitled === 'GENERAL' ? `basic pay up to ${formatRupees(band.generalUpTo).replace(/\.00$/, '')}` : entitled === 'SEMI' ? `basic pay up to ${formatRupees(band.semiUpTo).replace(/\.00$/, '')}` : `basic pay above ${formatRupees(band.semiUpTo).replace(/\.00$/, '')}`
  const nearest = claim.scheme === 'csma' || isNotListed(claim.hospitalType)

  return (
    <form className="officer-form" onSubmit={(e) => e.preventDefault()} noValidate>
      {showAll && errors.length > 0 && (
        <div role="alert" className="error-box">
          <p>Please fix {errors.length === 1 ? 'this' : `these ${errors.length} things`} before the medical bill can be worked out:</p>
          <ul>{errors.map((e, i) => <li key={i}>{whereOf(e.field)}: {e.message}</li>)}</ul>
        </div>
      )}
      <section aria-labelledby="med-officer-h">
        <h3 id="med-officer-h">Officer</h3>
        <OfficerDetails officer={claim.officer} set={(x) => set({ officer: { ...claim.officer, ...x } })} err={err} />
        <div className="grid">
          <SelectField label="Scheme" value={claim.scheme} options={opts(['cghs', 'csma'] as const, SCHEME_NAMES)} onChange={(v) => set({ scheme: v as MedClaim['scheme'] })} />
          <TextField label={claim.scheme === 'cghs' ? 'CGHS card number' : 'CS(MA) identity number'} value={claim.cardNo} onChange={(v) => set({ cardNo: v })} error={err('cardNo')} />
          <SelectField label="Patient" value={claim.patient} options={opts(RELATIONS, RELATION_NAMES)} onChange={(v) => set({ patient: v as MedClaim['patient'] })} hint="Relationship only. Do not write the illness anywhere on this form." />
        </div>
        {entitled && <p className="hint">Entitled ward: {WARD_NAMES[entitled]} ({bandText})</p>}
      </section>

      <section aria-labelledby="med-treat-h">
        <h3 id="med-treat-h">Hospital and dates</h3>
        <div className="grid">
          <SelectField label="Hospital type" value={claim.hospitalType} options={opts(HOSPITAL_TYPES, HOSPITAL_TYPE_NAMES)} onChange={(v) => set({ hospitalType: v as MedClaim['hospitalType'] })} />
          <TextField label="Hospital name" value={claim.hospitalName} onChange={(v) => set({ hospitalName: v })} error={err('hospitalName')} />
          <SelectField label="City for rates" value={cityValue}
            options={[{ value: '', label: 'Choose…' }, ...cities.map((c) => ({ value: c.name, label: c.name })), { value: OTHER_CITY, label: 'Another city' }]}
            onChange={(v) => set({ city: v === OTHER_CITY ? 'Another city' : v })}
            hint={nearest ? 'Outside a CGHS city, choose the nearest CGHS city: its rates apply.' : undefined} />
          <SelectField label="Admitted or OPD" value={claim.visit} options={[{ value: 'inpatient', label: 'Admitted to hospital' }, { value: 'opd', label: 'OPD visit' }]} onChange={(v) => set({ visit: v as MedClaim['visit'] })} />
          {claim.visit === 'opd' ? (
            <TextField label="Date of OPD visit" type="date" value={claim.opdDate} onChange={(v) => set({ opdDate: v })} error={err('opdDate')} />
          ) : (
            <>
              <TextField label="Date of admission" type="date" value={claim.admitted} onChange={(v) => set({ admitted: v })} error={err('admitted')} />
              <TextField label="Date of discharge" type="date" value={claim.discharged} onChange={(v) => set({ discharged: v })} error={err('discharged')} />
              <SelectField label="Ward stayed in" value={claim.wardStayed} options={opts(WARDS, WARD_NAMES)} onChange={(v) => set({ wardStayed: v as MedClaim['wardStayed'] })} hint="A higher ward than entitled is paid at the entitled ward's rate." />
            </>
          )}
        </div>
        {cityValue === OTHER_CITY && <p role="alert" className="error">{CITY_NOT_LOADED}</p>}
        {list && <p className="hint">CGHS rate list of {list.effectiveFrom.split('-').reverse().join('.')}.</p>}
      </section>

      <ItemRows claim={claim} set={set} err={err} list={list} />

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
