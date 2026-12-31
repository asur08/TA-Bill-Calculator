import { useEffect, useMemo, useState } from 'react'
import { openKindStore } from '../../register/kindStore'
import type { MedEntry } from '../../register/medEntry'
import { calculateMedical } from '../../rules/medical'
import { KindMenu } from '../kinds/KindMenu'
import type { KindRoute } from '../useSection'
import { MedChecker } from './MedChecker'
import { MedForm } from './MedForm'
import { MedRegister } from './MedRegister'
import { MedResultScreen } from './MedResult'
import { useCghsBook } from './useCghsBook'
import { useMedDraft } from './useMedDraft'

/** The Medical tab (CGHS and CS(MA)): its own form, draft, checker and register, apart from TA and LTC. */
export function MedSection({ route, go }: { route: KindRoute; go: (r: KindRoute) => void }) {
  const [claim, setClaim, reset] = useMedDraft()
  const { book, problem } = useCghsBook()
  const [showAll, setShowAll] = useState(false)
  /** Its own database; the register of the earlier medical form ('med-register') is not used. */
  const store = useMemo(() => openKindStore<MedEntry>('cghs-register'), [])
  useEffect(() => () => store.close(), [store])
  // A new claim gets the latest rate list once the list has loaded.
  useEffect(() => {
    if (book && claim.rateListDate === '') setClaim({ ...claim, rateListDate: book.lists[book.lists.length - 1]?.effectiveFrom ?? '' })
  }, [book, claim, setClaim])

  const workOut = () => {
    if (!book) return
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
        {!book && !problem && <p>Loading the CGHS rate list…</p>}
        {book && route === 'form' && (
          <section>
            <h2>Medical claim</h2>
            <p className="hint">For CGHS card holders and CS(MA). Rates are loaded for Tier II cities (Kochi and Thiruvananthapuram). The form is kept in this browser until you start a new claim.</p>
            <div className="toolbar"><button type="button" onClick={startNew}>Start new medical claim</button></div>
            <MedForm key={claim.claimId} claim={claim} onChange={setClaim} showAll={showAll} book={book} />
            <div className="actions"><button type="button" className="primary" onClick={workOut}>Work out the medical bill</button></div>
          </section>
        )}
        {book && route === 'result' && <MedResultScreen claim={claim} book={book} onClear={() => { reset(); go('form') }} />}
        {/* Kept on the page (hidden) so a bill being checked is not lost when another medical screen is opened. */}
        {book && <div hidden={route !== 'checker'}><MedChecker store={store} book={book} /></div>}
        {route === 'register' && <MedRegister store={store} />}
      </main>
    </>
  )
}
