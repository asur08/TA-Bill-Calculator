import { useId, useState, type KeyboardEvent } from 'react'
import { searchCodes, type CodeMatch, type RateList } from '../../rules/medical'

/** Find a CGHS code by code or name: up to 20 matches; arrow keys and Enter, or a click. */
export function CodeSearch({ list, onPick }: { list: RateList; onPick: (m: CodeMatch) => void }) {
  const id = useId()
  const [text, setText] = useState('')
  const [active, setActive] = useState(-1)
  const matches = searchCodes(list, text)
  const pick = (m: CodeMatch) => { setText(''); setActive(-1); onPick(m) }
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' && matches.length) { e.preventDefault(); setActive((a) => Math.min(a + 1, matches.length - 1)) }
    else if (e.key === 'ArrowUp' && matches.length) { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && matches[active]) { e.preventDefault(); pick(matches[active]) }
    else if (e.key === 'Escape') setText('')
  }
  return (
    <div className="field code-picker">
      <label htmlFor={id}>Find CGHS code or name</label>
      <input id={id} type="text" role="combobox" autoComplete="off" value={text} aria-expanded={matches.length > 0} aria-controls={`${id}-list`}
        aria-activedescendant={matches[active] ? `${id}-o${active}` : undefined}
        onChange={(e) => { setText(e.target.value); setActive(-1) }} onKeyDown={onKey} />
      {matches.length > 0 && (
        <ul id={`${id}-list`} role="listbox" className="code-list">
          {matches.map((m, i) => (
            <li key={m.code} id={`${id}-o${i}`} role="option" aria-selected={i === active} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(m)}>
              {m.code} — {m.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
