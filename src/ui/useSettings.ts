import { useCallback, useState } from 'react'
import { DEFAULT_SETTINGS, type Settings } from '../rules'

const KEY = 'ta.settings'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** Reads saved settings field by field; anything missing or of the wrong type takes its default. */
function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!isObj(raw)) return structuredClone(DEFAULT_SETTINGS)
    const x = isObj(raw.xClass) ? raw.xClass : {}
    const xOk = typeof x.enabled === 'boolean' && typeof x.applyMultiplier === 'boolean' && Array.isArray(x.cities) && x.cities.every((c) => typeof c === 'string')
    return {
      roundTotal: typeof raw.roundTotal === 'boolean' ? raw.roundTotal : DEFAULT_SETTINGS.roundTotal,
      xClass: xOk ? { enabled: x.enabled as boolean, applyMultiplier: x.applyMultiplier as boolean, cities: x.cities as string[] } : structuredClone(DEFAULT_SETTINGS.xClass),
      qrMaxVersion: typeof raw.qrMaxVersion === 'number' && raw.qrMaxVersion >= 1 && raw.qrMaxVersion <= 40 ? raw.qrMaxVersion : DEFAULT_SETTINGS.qrMaxVersion,
      hotelGstOnTop: typeof raw.hotelGstOnTop === 'boolean' ? raw.hotelGstOnTop : DEFAULT_SETTINGS.hotelGstOnTop,
      printQr: typeof raw.printQr === 'boolean' ? raw.printQr : DEFAULT_SETTINGS.printQr,
    }
  } catch {
    return structuredClone(DEFAULT_SETTINGS)
  }
}

/** The office's settings, kept in this browser only. */
export function useSettings(): [Settings, (s: Settings) => void] {
  const [settings, setState] = useState<Settings>(load)
  const set = useCallback((s: Settings) => {
    setState(s)
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* private mode: keep it for this visit only */ }
  }, [])
  return [settings, set]
}
