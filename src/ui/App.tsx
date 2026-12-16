import { useState, type ChangeEvent, type ReactNode } from 'react'
import { decodeBill } from '../codec/codec'
import { calculateClaim, validateClaim } from '../rules'
import { OfficerForm } from './officer/OfficerForm'
import { ResultScreen } from './result/ResultScreen'
import { decodeFailureMessage } from './messages'
import { useDraft } from './useDraft'
import { useSettings } from './useSettings'
import { useHashRoute, type Route } from './useHashRoute'
import './app.css'

const MENU: { route: Route; label: string }[] = [
  { route: 'officer', label: 'Officer form' },
  { route: 'checker', label: 'Checker' },
  { route: 'register', label: 'Register' },
  { route: 'settings', label: 'Settings' },
]

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result ?? ''))
    r.onerror = () => reject(r.error)
    r.readAsText(file)
  })
}

function Placeholder({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

export default function App() {
  const [route, navigate] = useHashRoute()
  const [claim, setClaim, resetClaim] = useDraft()
  const [settings] = useSettings()
  const [showAll, setShowAll] = useState(false)
  const [loadError, setLoadError] = useState('')

  const errors = validateClaim(claim)

  const workOut = () => {
    if (calculateClaim(claim, settings).errors.length > 0) {
      setShowAll(true)
      return
    }
    navigate('result')
  }

  const startNew = () => {
    if (!window.confirm('Start a new claim? What you have typed will be cleared.')) return
    resetClaim()
    setShowAll(false)
    setLoadError('')
  }

  const openFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try {
      const result = decodeBill(await readText(file))
      if (result.ok) {
        setClaim(result.payload.claim)
        setShowAll(false)
        setLoadError('')
      } else {
        setLoadError(decodeFailureMessage(result.reason))
      }
    } catch {
      setLoadError(decodeFailureMessage('damaged'))
    }
    try { input.value = '' } catch { /* some browsers refuse; the next pick still works */ }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>TA Bill Calculator</h1>
        <nav aria-label="Screens">
          {MENU.map((m) => (
            <a key={m.route} href={`#/${m.route}`} aria-current={route === m.route ? 'page' : undefined} onClick={(e) => { e.preventDefault(); navigate(m.route) }}>
              {m.label}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {route === 'officer' && (
          <section>
            <h2>Officer form</h2>
            <div className="toolbar">
              <label className="file-button">
                Open a .tabill file to edit
                <input type="file" accept=".tabill,text/plain" onChange={openFile} />
              </label>
              <button type="button" onClick={startNew}>Start new claim</button>
            </div>
            {loadError && <p role="alert" className="error">{loadError}</p>}
            <OfficerForm claim={claim} onChange={setClaim} errors={errors} showAll={showAll} />
            <div className="actions">
              <button type="button" className="primary" onClick={workOut}>Work out the bill</button>
            </div>
          </section>
        )}
        {route === 'result' && <ResultScreen claim={claim} settings={settings} />}
        {route === 'checker' && <Placeholder title="Checker"><p>For the accounts section.</p></Placeholder>}
        {route === 'register' && <Placeholder title="Register"><p>Bills passed in this browser.</p></Placeholder>}
        {route === 'settings' && <Placeholder title="Settings"><p>Office settings.</p></Placeholder>}
      </main>
    </div>
  )
}
