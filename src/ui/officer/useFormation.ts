/**
 * The officer's formation (Directorate or Commissionerate): a choice remembered by this browser, shared by the TA, LTC
 * and Medical forms. It only picks the designation list; it is not part of any claim.
 */
import { useSyncExternalStore } from 'react'
import { FORMATIONS, type Formation } from '../../rules'

const KEY = 'formation'
const listeners = new Set<() => void>()

function read(): Formation {
  try {
    const v = localStorage.getItem(KEY)
    return (FORMATIONS as readonly string[]).includes(v ?? '') ? (v as Formation) : 'directorate'
  } catch {
    return 'directorate'
  }
}

let current: Formation | null = null
const get = () => (current ??= read())

export function setFormation(f: Formation): void {
  current = f
  try { localStorage.setItem(KEY, f) } catch { /* private mode: the choice lasts until the page closes */ }
  listeners.forEach((l) => l())
}

function subscribe(l: () => void): () => void {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) { current = null; l() } }
  window.addEventListener('storage', onStorage)
  return () => { listeners.delete(l); window.removeEventListener('storage', onStorage) }
}

export function useFormation(): Formation {
  return useSyncExternalStore(subscribe, get, get)
}

/** For tests: forget the cached choice so the next read comes from storage. */
export function resetFormationCache(): void {
  current = null
}
