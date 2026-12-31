/**
 * The officer's own details. Designation is picked from the office list (or typed under "Other"); picking one fills
 * its usual pay level and the first basic pay step of that level. Basic pay is picked from the level's pay steps.
 */
import { useState } from 'react'
import { designationNamed, designationsFor, FORMATION_NAMES, FORMATIONS, formationOf, formatRupees, payStepsOf, type Claim, type Formation } from '../../rules'
import { SelectField, TextField } from '../fields'
import { setFormation, useFormation } from './useFormation'

interface Props {
  officer: Claim['officer']
  set: (patch: Partial<Claim['officer']>) => void
  err: (path: string) => string | undefined
}

const OTHER = 'other'
const LEVELS = Array.from({ length: 18 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))
const rupees = (p: number) => formatRupees(p).replace(/\.00$/, '')

/** Keep the basic pay if it is a step of the level; otherwise move to the level's first step. */
function payFor(level: number, basicPay: number): number {
  const steps = payStepsOf(level)
  return steps.includes(basicPay) || steps.length === 0 ? basicPay : steps[0]
}

export function OfficerDetails({ officer: o, set, err }: Props) {
  const chosen = useFormation()
  // A designation found in only one list shows that list, whatever was last chosen.
  const formation = formationOf(o.designation) ?? chosen
  const list = designationsFor(formation)
  const listed = designationNamed(o.designation)
  const [typing, setTyping] = useState(!listed && o.designation.trim() !== '')

  const pickFormation = (v: string) => {
    const f = v as Formation
    setFormation(f)
    if (listed && !designationsFor(f).includes(listed)) set({ designation: '' })
  }
  const choice = listed ? listed.name : typing ? OTHER : ''

  const pickDesignation = (v: string) => {
    if (v === OTHER) {
      setTyping(true)
      set({ designation: '' })
      return
    }
    setTyping(false)
    const d = designationNamed(v)
    if (!d) { set({ designation: '' }); return }
    set({ designation: d.name, payLevel: d.level, basicPay: payFor(d.level, o.basicPay) })
  }

  const note = listed?.note ?? (listed?.toConfirm ? `Level ${listed.level} is to be confirmed by the office. Change the pay level if needed.` : undefined)

  const steps = payStepsOf(o.payLevel)
  const payOptions = [
    ...(o.basicPay === 0 ? [{ value: '0', label: 'Choose' }] : []),
    ...(o.basicPay !== 0 && !steps.includes(o.basicPay) ? [{ value: String(o.basicPay), label: `${rupees(o.basicPay)} (not a pay step of Level ${o.payLevel})` }] : []),
    ...steps.map((p) => ({ value: String(p), label: rupees(p) })),
  ]

  return (
    <div className="grid">
      <SelectField
        label="Formation"
        value={formation}
        onChange={pickFormation}
        options={FORMATIONS.map((f) => ({ value: f, label: FORMATION_NAMES[f] }))}
        hint="Directorate or Commissionerate: it decides which designations are listed."
      />
      <TextField required label="Name" value={o.name} onChange={(v) => set({ name: v })} error={err('officer.name')} autoComplete="name" />
      <SelectField
        required
        label="Designation"
        value={choice}
        onChange={pickDesignation}
        options={[{ value: '', label: 'Choose' }, ...list.map((d) => ({ value: d.name, label: d.name })), { value: OTHER, label: 'Other (type it)' }]}
        error={typing ? undefined : err('officer.designation')}
        hint={note}
      />
      {typing && (
        <TextField required label="Designation (type it)" value={o.designation} onChange={(v) => set({ designation: v })} error={err('officer.designation')} />
      )}
      <TextField label="Employee ID (optional)" value={o.employeeId} onChange={(v) => set({ employeeId: v })} error={err('officer.employeeId')} />
      <SelectField
        label="Pay level"
        value={String(o.payLevel)}
        onChange={(v) => set({ payLevel: Number(v), basicPay: payFor(Number(v), o.basicPay) })}
        options={LEVELS}
        error={err('officer.payLevel')}
      />
      <SelectField
        label="Basic pay (Rs)"
        value={String(o.basicPay)}
        onChange={(v) => set({ basicPay: Number(v) })}
        options={payOptions}
        hint={`Your step in the 7th CPC pay matrix for Level ${o.payLevel}.`}
        error={err('officer.basicPay')}
      />
      <TextField
        required
        label="Headquarters"
        value={o.headquarters}
        onChange={(v) => set({ headquarters: v })}
        error={err('officer.headquarters')}
        hint={'Type the town, for example "Kochi", not the office name. Write it the same way in the journeys: that is how the app knows you are back at headquarters.'}
      />
    </div>
  )
}
