import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { decodeBill } from '../codec/codec'
import { openRegister } from '../register/register'
import { calculateClaim, validateClaim } from '../rules'
import { CheckerScreen } from './checker/CheckerScreen'
import { OfficerForm } from './officer/OfficerForm'
import { RegisterScreen } from './register/RegisterScreen'
import { ResultScreen } from './result/ResultScreen'
import { decodeFailureMessage } from './messages'
import { readText } from './readText'
import { useDraft } from './useDraft'
import { SettingsScreen } from './settings/SettingsScreen'
import { useSettings } from './useSettings'
import { useHashRoute, type Route } from './useHashRoute'
import './app.css'

const MENU: { route: Route; label: string }[] = [
  { route: 'officer', label: 'Officer form' },
  { route: 'checker', label: 'Checker' },
  { route: 'register', label: 'Register' },
  { route: 'settings', label: 'Settings' },
]

export default function App() {
  const [route, navigate] = useHashRoute()
  const [claim, setClaim, resetClaim] = useDraft()
  const [settings, setSettings] = useSettings()
  const register = useMemo(() => openRegister(), [])
  useEffect(() => () => register.close(), [register])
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
    if (!window.confirm('Start a new claim? The journeys, hotel stays and other items will be cleared. Your own details are kept.')) return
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
        {/* Kept on the page (hidden) so a bill being checked is not lost when another screen is opened. */}
        <div hidden={route !== 'checker'}>
          <CheckerScreen settings={settings} register={register} active={route === 'checker'} />
        </div>
        {route === 'register' && <RegisterScreen register={register} />}
        {route === 'settings' && <SettingsScreen settings={settings} onChange={setSettings} />}
      </main>
    </div>
  )
}
