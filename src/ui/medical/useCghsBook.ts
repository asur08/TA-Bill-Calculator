import { useEffect, useState } from 'react'
import type { RateBook } from '../../rules/medical'

/** The CGHS rate lists, loaded only when the Medical tab is opened (the file is large). */
export function useCghsBook(): { book: RateBook | null; problem: string } {
  const [state, setState] = useState<{ book: RateBook | null; problem: string }>({ book: null, problem: '' })
  useEffect(() => {
    let on = true
    import('../../data/cghs-rates.json').then(
      (m) => { if (on) setState({ book: m.default as unknown as RateBook, problem: '' }) },
      () => { if (on) setState({ book: null, problem: 'The CGHS rate list could not be loaded. Reload the page.' }) },
    )
    return () => { on = false }
  }, [])
  return state
}
