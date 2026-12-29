import type { Claim, ValidationError } from '../../rules'
import { HotelRows } from './HotelRows'
import { JourneyRows } from './JourneyRows'
import { OfficerDetails } from './OfficerDetails'
import { OtherDetails } from './OtherDetails'
import { TaxiRows } from './TaxiRows'
import { TeamPanel } from './TeamPanel'

interface Props {
  claim: Claim
  onChange: (c: Claim) => void
  errors: ValidationError[]
  /** Show every error (after the officer asks for the bill); otherwise only errors on boxes that have something typed. */
  showAll?: boolean
  /** A team file was opened from the form. */
  onOpenTeam?: (text: string) => void
}

/** Where a problem is, in the words of the form: "Journey 2", "Hotel stay 1", "Officer"... */
function whereOf(field: string): string {
  const [head, index] = field.split('.')
  const n = Number(index) + 1
  switch (head) {
    case 'officer': return 'Officer'
    case 'journeys': return index === undefined ? 'Journeys' : `Journey ${n}`
    case 'hotelStays': return `Hotel stay ${n}`
    case 'localTaxi': return `Local taxi ${n}`
    case 'team': return 'Team trip'
    default: return 'Other items'
  }
}

function valueAt(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v === null || typeof v !== 'object' ? undefined : (v as Record<string, unknown>)[k]), obj)
}

export function OfficerForm({ claim, onChange, errors, showAll = false, onOpenTeam }: Props) {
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
      <TeamPanel claim={claim} set={set} onOpenTeam={onOpenTeam} />
      <section aria-labelledby="officer-h">
        <h3 id="officer-h">Officer</h3>
        <OfficerDetails officer={o} set={up} err={err} />
      </section>
      <JourneyRows claim={claim} set={set} err={err} />
      <HotelRows claim={claim} set={set} err={err} />
      <TaxiRows claim={claim} set={set} err={err} />
      <OtherDetails claim={claim} set={set} err={err} />
    </form>
  )
}
