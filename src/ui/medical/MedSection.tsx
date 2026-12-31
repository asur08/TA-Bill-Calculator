import { useEffect, useMemo, useState } from 'react'
import { openKindStore } from '../../register/kindStore'
import type { MedEntry } from '../../register/medEntry'
import { calculateMedical } from '../../rules/medical'
import { KindMenu } from '../kinds/KindMenu'
import type { KindRoute } from '../useSection'
import { MedForm } from './MedForm'
import { MedResultScreen } from './MedResult'
import { MedChecker } from './MedChecker'
import { MedRegister } from './MedRegister'
import { useMedDraft } from './useMedDraft'
import { useRateBook } from './useRateBook'

/** The Medical tab (CGHS, serving officers): its own form, draft, checker and register, apart from TA and LTC. */
export function MedSection({ route, go }: { route: KindRoute; go: (r: KindRoute) => void }) {
  const [claim, setClaim, reset] = useMedDraft()
  const { book, empty, problem } = useRateBook()
  const [showAll, setShowAll] = useState(false)
  /** The medical register: its own database, never the TA or LTC one. */
  const store = useMemo(() => openKindStore<MedEntry>('med-register'), [])
  useEffect(() => () => store.close(), [store])
  const workOut = () => {
    if (calculateMedical(claim, book).errors.length > 0) { setShowAll(true); return }
    go('result')
  }
  const startNew = () => {
    if (!window.confirm('Start a new medical claim? Everything in the medical form will be cleared, including the officer details. This cannot be undone.')) return
    reset()
    setShowAll(false)
  }
  return (
    <>
      <KindMenu label="Medical screens" base="med" route={route} go={go} />
      <main>
        {problem && <p role="alert" className="error-box">{problem}</p>}
        {route === 'form' && (
          <section>
            <h2>Medical claim</h2>
            <p className="hint">For CGHS card holders. The form is kept in this browser until you start a new claim: on a shared computer, use "Start new medical claim" when you are done.</p>
            <div className="toolbar">
              <button type="button" onClick={startNew}>Start new medical claim</button>
            </div>
            <MedForm key={claim.claimId} claim={claim} onChange={setClaim} showAll={showAll} book={book} bookEmpty={empty} />
            <div className="actions">
              <button type="button" className="primary" onClick={workOut}>Work out the medical bill</button>
            </div>
          </section>
        )}
        {route === 'result' && <MedResultScreen claim={claim} book={book} onClear={() => { reset(); go('form') }} />}
        {/* Kept on the page (hidden) so a bill being checked is not lost when another medical screen is opened. */}
        <div hidden={route !== 'checker'}>
          <MedChecker store={store} book={book} />
        </div>
        {route === 'register' && <MedRegister store={store} />}
      </main>
    </>
  )
}
