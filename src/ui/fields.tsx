/** Small form pieces: every box has a label, a hint and an error tied to it for screen readers. */
import { useEffect, useId, useState, type ReactNode } from 'react'
import { parseRupees, rupeesText } from './format'

interface Shared { label: string; error?: string; hint?: string; required?: boolean }

function Shell({ label, error, hint, required, id, children }: Shared & { id: string; children: (aria: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string; 'aria-required'?: boolean }) => ReactNode }) {
  const hintId = `${id}-hint`
  const errId = `${id}-err`
  const describedBy = [hint ? hintId : '', error ? errId : ''].filter(Boolean).join(' ') || undefined
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': describedBy, 'aria-required': required || undefined })}
      {hint && <p id={hintId} className="hint">{hint}</p>}
      {/* Not an alert: after "Work out the bill" the form shows ONE summary alert instead of one per box. */}
      {error && <p id={errId} className="error">{error}</p>}
    </div>
  )
}

export function TextField(p: Shared & { value: string; onChange: (v: string) => void; type?: 'text' | 'date' | 'datetime-local'; autoComplete?: string; list?: string }) {
  const id = useId()
  return (
    <Shell {...p} id={id}>
      {(aria) => <input {...aria} type={p.type ?? 'text'} list={p.list} value={p.value} autoComplete={p.autoComplete ?? 'off'} onChange={(e) => p.onChange(e.target.value)} />}
    </Shell>
  )
}

/** Rupees typed by a person; the claim keeps whole paise. Keystrokes that are not an amount are ignored. */
export function MoneyField(p: Shared & { value: number; onChange: (paise: number) => void }) {
  const id = useId()
  const [text, setText] = useState(rupeesText(p.value))
  useEffect(() => {
    if (parseRupees(text) !== p.value) setText(rupeesText(p.value))
  }, [p.value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Shell {...p} id={id}>
      {(aria) => (
        <input
          {...aria}
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            const parsed = parseRupees(e.target.value)
            if (parsed === null) return
            setText(e.target.value)
            p.onChange(parsed)
          }}
        />
      )}
    </Shell>
  )
}

/** A number such as km; blank means "not entered". */
export function NumberField(p: Shared & { value: number | undefined; onChange: (n: number | undefined) => void }) {
  const id = useId()
  const [text, setText] = useState(p.value === undefined ? '' : String(p.value))
  useEffect(() => {
    const current = text.trim() === '' ? undefined : Number(text)
    if (current !== p.value) setText(p.value === undefined ? '' : String(p.value))
  }, [p.value]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Shell {...p} id={id}>
      {(aria) => (
        <input
          {...aria}
          type="text"
          inputMode="decimal"
          value={text}
          onChange={(e) => {
            const t = e.target.value
            if (t.trim() !== '' && !/^\d*\.?\d*$/.test(t.trim())) return
            setText(t)
            p.onChange(t.trim() === '' || t.trim() === '.' ? undefined : Number(t))
          }}
        />
      )}
    </Shell>
  )
}

export function SelectField(p: Shared & { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  const id = useId()
  return (
    <Shell {...p} id={id}>
      {(aria) => (
        <select {...aria} value={p.value} onChange={(e) => p.onChange(e.target.value)}>
          {p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )}
    </Shell>
  )
}

export function CheckField(p: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  const hintId = useId()
  return (
    <div className="field check">
      <label>
        <input type="checkbox" checked={p.checked} aria-describedby={p.hint ? hintId : undefined} onChange={(e) => p.onChange(e.target.checked)} />
        <span>{p.label}</span>
      </label>
      {p.hint && <p id={hintId} className="hint">{p.hint}</p>}
    </div>
  )
}
