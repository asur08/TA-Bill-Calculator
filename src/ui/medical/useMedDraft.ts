import { useCallback, useState } from 'react'
import { isMedClaim } from '../../codec/medCodec'
import type { MedClaim } from '../../rules/medical'
import { todayLocal } from '../claimFactory'
import { emptyMedClaim, newMedId } from './medFactory'

/** Its own key: the TA and LTC drafts are never read or written here. A draft from the old medical form is dropped. */
const KEY = 'med.draft'
const fresh = () => emptyMedClaim(todayLocal(), newMedId(), null)

function load(): MedClaim {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return isMedClaim(raw) ? raw : fresh()
  } catch {
    return fresh()
  }
}

export function useMedDraft(): [MedClaim, (c: MedClaim) => void, () => void] {
  const [claim, setState] = useState<MedClaim>(load)
  const set = useCallback((c: MedClaim) => {
    setState(c)
    try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* storage full or private mode: the form still works */ }
  }, [])
  const reset = useCallback(() => set(fresh()), [set])
  return [claim, set, reset]
}
