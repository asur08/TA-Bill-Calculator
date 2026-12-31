import { useEffect, useId, useState, type KeyboardEvent } from 'react'
import { formatRupees } from '../../rules'
import { searchItems, type RateBook, type RateItem } from '../../rules/medical'

/** Find a CGHS code by code or name: up to 20 matches, arrow keys and Enter, or a click. Rates shown are the Tier I base rates. */
export function CodePicker({ book, value, onPick, label }: { book: RateBook; value: string; onPick: (item: RateItem | null) => void; label: string }) {
  const id = useId()
  const listId = `${id}-list`
  const [text, setText] = useState(value)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  useEffect(() => { setText(value) }, [value])
  const matches = open ? searchItems(book, text) : []
  const pick = (item: RateItem) => { setText(item.code); setOpen(false); setActive(-1); onPick(item) }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && matches.length > 0) { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)) }
    else if (e.key === 'ArrowUp' && matches.length > 0) { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && active >= 0 && matches[active]) { e.preventDefault(); pick(matches[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }
  return (
    <div className="field code-picker">
      <label htmlFor={id}>{label}</label>
      <input
        id={id} type="text" role="combobox" autoComplete="off" value={text} aria-expanded={matches.length > 0} aria-controls={listId}
        aria-activedescendant={active >= 0 && matches[active] ? `${id}-o${active}` : undefined}
        onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1) }} onKeyDown={onKey}
      />
      {matches.length > 0 && (
        <ul id={listId} role="listbox" className="code-list">
          {matches.map((m, i) => (
            <li key={m.code} id={`${id}-o${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(m)}>
              {m.code} — {m.name} ({formatRupees(m.rate)})
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="link-button" onClick={() => { setText(''); setOpen(false); onPick(null) }}>No code</button>
    </div>
  )
}
