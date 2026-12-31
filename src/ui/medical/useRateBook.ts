import { useEffect, useState } from 'react'
import { checkRateBook, type RateBook } from '../../rules/medical/rateBook'

const EMPTY: RateBook = { version: 'none', source: '', effectiveFrom: '2025-10-13', base: 'Tier I, NABH, semi-private', items: [] }

/** The CGHS rate list, loaded only when the Medical tab is opened. A damaged list is refused (and the tab says why). */
export function useRateBook(): { book: RateBook; empty: boolean; problem: string | null } {
  const [state, setState] = useState<{ book: RateBook; problem: string | null }>({ book: EMPTY, problem: null })
  useEffect(() => {
    let on = true
    import('../../rules/medical/data/cghs-rates.json').then(
      (m) => {
        if (!on) return
        const r = checkRateBook(m.default)
        setState(r.ok ? { book: r.book, problem: null } : { book: EMPTY, problem: `The CGHS rate list could not be used: ${r.problems.slice(0, 3).join('; ')}` })
      },
      () => { if (on) setState({ book: EMPTY, problem: 'The CGHS rate list could not be loaded.' }) },
    )
    return () => { on = false }
  }, [])
  return { ...state, empty: state.book.items.length === 0 }
}
