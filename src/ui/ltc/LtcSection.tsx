import { useEffect, useMemo, useState } from 'react'
import { openKindStore } from '../../register/kindStore'
import type { LtcEntry } from '../../register/ltcEntry'
import { calculateLtc } from '../../rules/ltc'
import { KindMenu } from '../kinds/KindMenu'
import type { KindRoute } from '../useSection'
import { LtcChecker } from './LtcChecker'
import { LtcForm } from './LtcForm'
import { LtcRegister } from './LtcRegister'
import { LtcResultScreen } from './LtcResult'
import { useLtcDraft } from './useLtcDraft'

/** The LTC tab: its own form, draft, checker and register, apart from the TA bill. */
export function LtcSection({ route, go }: { route: KindRoute; go: (r: KindRoute) => void }) {
  const [claim, setClaim, reset] = useLtcDraft()
  const [showAll, setShowAll] = useState(false)
  /** The LTC register: its own database, never the TA one. */
  const store = useMemo(() => openKindStore<LtcEntry>('ltc-register'), [])
  useEffect(() => () => store.close(), [store])
  const workOut = () => {
    if (calculateLtc(claim).errors.length > 0) {
      setShowAll(true)
      return
    }
    go('result')
  }
  const startNew = () => {
    if (!window.confirm('Start a new LTC claim? Everything in the LTC form will be cleared, including the officer details. This cannot be undone.')) return
    reset()
    setShowAll(false)
  }
  return (
    <>
      <KindMenu label="LTC screens" base="ltc" route={route} go={go} />
      <main>
        {route === 'form' && (
          <section>
            <h2>LTC claim</h2>
            <div className="toolbar">
              <button type="button" onClick={startNew}>Start new LTC claim</button>
            </div>
            <LtcForm key={claim.claimId} claim={claim} onChange={setClaim} showAll={showAll} />
            <div className="actions">
              <button type="button" className="primary" onClick={workOut}>Work out the LTC bill</button>
            </div>
          </section>
        )}
        {route === 'result' && <LtcResultScreen claim={claim} />}
        {/* Kept on the page (hidden) so a bill being checked is not lost when another LTC screen is opened. */}
        <div hidden={route !== 'checker'}>
          <LtcChecker store={store} />
        </div>
        {route === 'register' && <LtcRegister store={store} />}
      </main>
    </>
  )
}
