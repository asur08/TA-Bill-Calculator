import { LtcSection } from './ltc/LtcSection'
import { MedSection } from './medical/MedSection'
import { TaSection } from './TaSection'
import { useRef } from 'react'
import { useSection, type KindRoute, type Section } from './useSection'
import './app.css'

const TABS: { section: Section; label: string }[] = [
  { section: 'ta', label: 'TA bill' },
  { section: 'ltc', label: 'LTC' },
  { section: 'med', label: 'Medical' },
]
const HREF: Record<Section, string> = { ta: '#/officer', ltc: '#/ltc', med: '#/med' }

/** Three tabs, one per kind of claim. The TA tab stays on the page (hidden) so a bill in its checker is kept. */
export default function App() {
  const [section, route, go] = useSection()
  // Once opened, the LTC and Medical tabs stay on the page (hidden), on the screen they were last on.
  const last = useRef<Partial<Record<Section, KindRoute>>>({})
  if (section !== 'ta' && route) last.current[section] = route
  const ltcRoute = last.current.ltc
  const medRoute = last.current.med
  return (
    <div className="app">
      <header className="app-header">
        <h1>TA Bill Calculator</h1>
        <nav aria-label="Claim type" className="tabs">
          {TABS.map((t) => (
            <a key={t.section} href={HREF[t.section]} aria-current={section === t.section ? 'page' : undefined} onClick={(e) => { e.preventDefault(); go(t.section) }}>
              {t.label}
            </a>
          ))}
        </nav>
      </header>
      <div hidden={section !== 'ta'}>
        <TaSection />
      </div>
      {ltcRoute && (
        <div className="ltc-tab" hidden={section !== 'ltc'}>
          <LtcSection route={ltcRoute} go={(r) => go('ltc', r)} />
        </div>
      )}
      {medRoute && (
        <div className="med-tab" hidden={section !== 'med'}>
          <MedSection route={medRoute} go={(r) => go('med', r)} />
        </div>
      )}
    </div>
  )
}
