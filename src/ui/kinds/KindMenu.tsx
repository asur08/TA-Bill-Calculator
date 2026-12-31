import type { KindRoute } from '../useSection'

/** The screens of the LTC or Medical tab. */
export function KindMenu({ label, base, route, go }: { label: string; base: 'ltc' | 'med'; route: KindRoute; go: (r: KindRoute) => void }) {
  const items: { r: KindRoute; text: string }[] = [
    { r: 'form', text: 'Form' },
    { r: 'checker', text: 'Checker' },
    { r: 'register', text: 'Register' },
  ]
  return (
    <div className="screen-nav">
      <nav aria-label={label}>
        {items.map((m) => (
          <a key={m.r} href={m.r === 'form' ? `#/${base}` : `#/${base}/${m.r}`} aria-current={route === m.r || (m.r === 'form' && route === 'result') ? 'page' : undefined}
            onClick={(e) => { e.preventDefault(); go(m.r) }}>
            {m.text}
          </a>
        ))}
      </nav>
    </div>
  )
}
