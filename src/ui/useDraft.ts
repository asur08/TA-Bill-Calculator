import { useCallback, useState } from 'react'
import { isClaim } from '../codec/codec'
import type { Claim } from '../rules'
import { emptyClaim, newId, todayLocal } from './claimFactory'

const KEY = 'ta.draft'

function fresh(): Claim {
  return emptyClaim(todayLocal(), newId())
}

function load(): Claim {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return isClaim(raw) ? raw : fresh()
  } catch {
    return fresh()
  }
}

function save(c: Claim): void {
  try { localStorage.setItem(KEY, JSON.stringify(c)) } catch { /* storage full or private mode: the form still works */ }
}

/** The claim being typed, kept in this browser so a refresh does not lose it. */
export function useDraft(): [Claim, (c: Claim) => void, () => void] {
  const [claim, setState] = useState<Claim>(load)
  const set = useCallback((c: Claim) => { setState(c); save(c) }, [])
  // A new claim gets a new claim ID and nothing carried over, except who the officer is.
  const reset = useCallback(() => set({ ...fresh(), officer: claim.officer }), [set, claim.officer])
  return [claim, set, reset]
}
