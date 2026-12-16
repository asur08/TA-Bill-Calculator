import type { ChecklistItem } from '../../rules'

export function Checklist({ items }: { items: ChecklistItem[] }) {
  if (items.length === 0) return <p>No documents to attach.</p>
  return (
    <ul className="checklist">
      {items.map((it) => (
        <li key={it.id}>
          <span className="box" aria-hidden="true">☐</span> {it.text}
        </li>
      ))}
    </ul>
  )
}
