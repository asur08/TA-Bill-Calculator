import { DEPENDENT_RELATIONS, RELATION_NAMES, RELATIONS, type FamilyMember, type LtcClaim } from '../../rules/ltc'
import { newRowId } from '../claimFactory'
import { CheckField, NumberField, SelectField, TextField } from '../fields'

interface Props { claim: LtcClaim; set: (patch: Partial<LtcClaim>) => void; err: (path: string) => string | undefined }

const RELATION_OPTIONS = RELATIONS.map((r) => ({ value: r, label: RELATION_NAMES[r] }))

export function FamilyRows({ claim, set, err }: Props) {
  const add = () => set({ members: [...claim.members, { id: newRowId('m'), relation: 'spouse', name: '', age: 0, dependent: true }] })
  const remove = (id: string) => set({
    members: claim.members.filter((m) => m.id !== id),
    journeys: claim.journeys.map((j) => ({ ...j, memberIds: j.memberIds.filter((x) => x !== id) })),
  })
  return (
    <section aria-labelledby="family-h">
      <h3 id="family-h">Who travelled</h3>
      {err('members') && <p className="error">{err('members')}</p>}
      {claim.members.map((m, i) => {
        const at = (f: string) => `members.${i}.${f}`
        const up = (patch: Partial<FamilyMember>) => set({ members: claim.members.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        return (
          <fieldset key={m.id} className="card">
            <legend>Family member {i + 1}</legend>
            <div className="grid">
              <SelectField label="Relation" value={m.relation} options={RELATION_OPTIONS} onChange={(v) => up({ relation: v as FamilyMember['relation'] })} />
              <TextField required label="Name" value={m.name} onChange={(v) => up({ name: v })} error={err(at('name'))} />
              <NumberField label="Age" value={m.age} onChange={(v) => up({ age: v === undefined ? 0 : Math.floor(v) })} error={err(at('age'))} />
            </div>
            {DEPENDENT_RELATIONS.includes(m.relation) && (
              <CheckField label="Dependent on me and living with me" checked={m.dependent} onChange={(v) => up({ dependent: v })}
                hint="Income up to Rs 9,000 a month plus DA (to be confirmed)" />
            )}
            {claim.members.length > 1 && (
              <button type="button" className="link-button" aria-label={`Remove family member ${i + 1}`} onClick={() => remove(m.id)}>Remove</button>
            )}
          </fieldset>
        )
      })}
      <button type="button" onClick={add}>Add family member</button>
    </section>
  )
}
