import { ITEM_KIND_NAMES, MODE_NAMES, MODES, type ItemKind, type MedClaim, type MedItem, type Mode, type RateList } from '../../rules/medical'
import { newRowId } from '../claimFactory'
import { MoneyField, NumberField, SelectField, TextField } from '../fields'
import { CodeSearch } from './CodeSearch'

interface Props { claim: MedClaim; set: (patch: Partial<MedClaim>) => void; err: (path: string) => string | undefined; list: RateList | undefined }

const FREE_KINDS = (['medicine', 'implant', 'other'] as const).map((k) => ({ value: k, label: ITEM_KIND_NAMES[k] }))
const MODE_OPTIONS = MODES.map((m) => ({ value: m, label: MODE_NAMES[m] }))

export function ItemRows({ claim, set, err, list }: Props) {
  const add = (kind: ItemKind) => set({ items: [...claim.items, { id: newRowId('i'), kind, code: '', description: '', date: '', qty: 1, billed: 0, mode: 'normal' }] })
  return (
    <section aria-labelledby="med-items-h">
      <h3 id="med-items-h">Bill items</h3>
      <p className="hint">One row for each line of the hospital bill. Leave the date blank for the day of admission (or the OPD visit).</p>
      {err('items') && <p className="error">{err('items')}</p>}
      {claim.items.map((it, i) => {
        const at = (f: string) => `items.${i}.${f}`
        const up = (patch: Partial<MedItem>) => set({ items: claim.items.map((x, k) => (k === i ? { ...x, ...patch } : x)) })
        const name = it.kind === 'cghs' && it.code ? list?.codes[it.code]?.name : undefined
        return (
          <fieldset key={it.id} className="card" aria-label={`Bill item ${i + 1}`}>
            <legend>Bill item {i + 1}</legend>
            {it.kind === 'cghs' ? (
              <>
                {it.code && <p className="picked"><strong>{it.code}{name ? ` — ${name}` : ''}</strong></p>}
                {list && <CodeSearch list={list} onPick={(m) => up({ code: m.code })} />}
                {err(at('code')) && <p className="error">{err(at('code'))}</p>}
                <SelectField label="How it was done" value={it.mode} options={MODE_OPTIONS} onChange={(v) => up({ mode: v as Mode })} />
              </>
            ) : (
              <>
                <SelectField label="Kind of item" value={it.kind} options={FREE_KINDS} onChange={(v) => up({ kind: v as ItemKind })} />
                <TextField label="What it is" value={it.description} onChange={(v) => up({ description: v })} error={err(at('description'))} />
                <p className="hint">The checker decides this item.</p>
              </>
            )}
            <div className="grid">
              <NumberField label="Quantity or days" value={it.qty} onChange={(v) => up({ qty: v === undefined ? 0 : Math.floor(v) })} error={err(at('qty'))} />
              <MoneyField label="Amount on the bill (Rs)" value={it.billed} onChange={(v) => up({ billed: v })} error={err(at('billed'))} />
              <TextField label="Date (if not the first day)" type="date" value={it.date} onChange={(v) => up({ date: v })} error={err(at('date'))} />
            </div>
            <button type="button" className="link-button" aria-label={`Remove bill item ${i + 1}`} onClick={() => set({ items: claim.items.filter((_, k) => k !== i) })}>Remove</button>
          </fieldset>
        )
      })}
      <div className="toolbar">
        <button type="button" onClick={() => add('cghs')}>Add CGHS item</button>
        <button type="button" onClick={() => add('medicine')}>Add other item (medicines, implants…)</button>
      </div>
    </section>
  )
}
