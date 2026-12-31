import { useCallback, useState } from 'react'
import { isLtcClaim } from '../../codec/ltcCodec'
import type { LtcClaim } from '../../rules/ltc'
import { todayLocal } from '../claimFactory'
import { emptyLtcClaim, newLtcId } from './ltcFactory'

/** Its own key: the TA draft ('ta.draft') is never read or written here. */
const KEY = 'ltc.draft'

const fresh = () => emptyLtcClaim(todayLocal(), newLtcId())

function load(): LtcClaim {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return isLtcClaim(raw) ? raw : fresh()
  } catch {
    return fresh()
  }
}

/** The LTC claim being typed, kept in this browser so a refresh does not lose it. */
export function useLtcDraft(): [LtcClaim, (c: LtcClaim) => void, () => void] {
  const [claim, setState] = useState<LtcClaim>(load)
  const set = useCallback((c: LtcClaim) => {
    setState(c)
    try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* storage full or private mode: the form still works */ }
  }, [])
  const reset = useCallback(() => set(fresh()), [set])
  return [claim, set, reset]
}
