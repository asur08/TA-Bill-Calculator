import { useEffect, useMemo, useState } from 'react'
import { openRegister } from '../register/register'
import { applyTeamTrip, calculateClaim, validateClaim } from '../rules'
import { emptyClaim, newId, todayLocal } from './claimFactory'
import { JoinTeam, useTeamLink } from './officer/JoinTeam'
import { CheckerScreen } from './checker/CheckerScreen'
import { OfficerForm } from './officer/OfficerForm'
import { PfmsScreen } from './pfms/PfmsScreen'
import { RegisterScreen } from './register/RegisterScreen'
import { ResultScreen } from './result/ResultScreen'
import { useDraft } from './useDraft'
import { SettingsScreen } from './settings/SettingsScreen'
import { useSettings } from './useSettings'
import { useHashRoute, type Route } from './useHashRoute'
import './app.css'

const MENU: { route: Route; label: string }[] = [
  { route: 'officer', label: 'Officer form' },
  { route: 'pfms', label: 'PFMS sheet' },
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
  const [joining, joinProblem, openTeam] = useTeamLink()

  const join = (seat: number) => {
    if (!joining) return
    const hasClaim = claim.journeys.length + claim.hotelStays.length + claim.localTaxi.length > 0
    if (hasClaim && !window.confirm('Replace your current claim with this team trip? Your journeys, hotel stays and taxi are replaced; your officer details are kept.')) return
    setClaim(applyTeamTrip(joining, seat, { ...emptyClaim(todayLocal(), newId()), officer: claim.officer }))
    openTeam(null)
    setShowAll(false)
  }

  const errors = validateClaim(claim)

  const workOut = () => {
    if (calculateClaim(claim, settings).errors.length > 0) {
      setShowAll(true)
      return
    }
    navigate('result')
  }

  const startNew = () => {
    if (!window.confirm('Start a new claim? Everything in the form will be cleared, including the officer details. This cannot be undone.')) return
    resetClaim()
    setShowAll(false)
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
              <button type="button" onClick={startNew}>Start new claim</button>
            </div>
            {joinProblem && <p role="alert" className="error-box">{joinProblem}</p>}
            {joining && <JoinTeam trip={joining} onJoin={join} onCancel={() => openTeam(null)} />}
            <OfficerForm key={claim.claimId} claim={claim} onChange={setClaim} errors={errors} showAll={showAll} onOpenTeam={(text) => openTeam(text)} />
            <div className="actions">
              <button type="button" className="primary" onClick={workOut}>Work out the bill</button>
            </div>
          </section>
        )}
        {route === 'result' && <ResultScreen claim={claim} settings={settings} />}
        {route === 'pfms' && <PfmsScreen claim={claim} settings={settings} />}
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
