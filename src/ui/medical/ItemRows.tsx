import { CODED_GROUPS, ITEM_GROUP_NAMES, ITEM_GROUPS, type ItemGroup, type MedClaim, type MedItem, type RateBook } from '../../rules/medical'
import { newRowId } from '../claimFactory'
import { MoneyField, NumberField, SelectField, TextField } from '../fields'
import { CodePicker } from './CodePicker'

interface Props { claim: MedClaim; set: (patch: Partial<MedClaim>) => void; err: (path: string) => string | undefined; book: RateBook }

const GROUPS = ITEM_GROUPS.map((g) => ({ value: g, label: ITEM_GROUP_NAMES[g] }))

export function ItemRows({ claim, set, err, book }: Props) {
  const add = () => set({ items: [...claim.items, { id: newRowId('i'), group: 'package', code: '', description: '', qty: 1, amountPaid: 0, billNo: '' }] })
  return (
    <section aria-labelledby="med-items-h">
      <h3 id="med-items-h">Bill items</h3>
      <p className="hint">One row for each line of the hospital bill. For a package, procedure, test or consultation, find its CGHS code.</p>
      {err('items') && <p className="error">{err('items')}</p>}
      {claim.items.map((it, i) => {
        const at = (f: string) => `items.${i}.${f}`
        const up = (patch: Partial<MedItem>) => set({ items: claim.items.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        const coded = CODED_GROUPS.includes(it.group)
        return (
          <fieldset key={it.id} className="card" aria-label={`Bill item ${i + 1}`}>
            <legend>Bill item {i + 1}</legend>
            <div className="grid">
              <SelectField label="Kind of item" value={it.group} options={GROUPS}
                onChange={(v) => up({ group: v as ItemGroup, ...(CODED_GROUPS.includes(v as ItemGroup) ? {} : { code: '' }) })} />
              {coded && book.items.length > 0 && (
                <CodePicker book={book} value={it.code} label="CGHS code or name"
                  onPick={(r) => up(r ? { code: r.code, description: it.description.trim() ? it.description : r.name, group: r.group } : { code: '' })} />
              )}
              {err(at('code')) && <p className="error">{err(at('code'))}</p>}
              <TextField required label="What it is" value={it.description} onChange={(v) => up({ description: v })} error={err(at('description'))} />
              <NumberField label="How many (or days)" value={it.qty} onChange={(v) => up({ qty: v === undefined ? 0 : Math.floor(v) })} error={err(at('qty'))} />
              <MoneyField label="Amount paid (Rs)" value={it.amountPaid} onChange={(v) => up({ amountPaid: v })} error={err(at('amountPaid'))} />
              <TextField label="Hospital bill number" value={it.billNo} onChange={(v) => up({ billNo: v })} />
            </div>
            <button type="button" className="link-button" aria-label={`Remove bill item ${i + 1}`} onClick={() => set({ items: claim.items.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <button type="button" onClick={add}>Add bill item</button>
    </section>
  )
}
