import type { RateList } from './cghsTypes'

export interface CodeMatch { code: string; name: string; speciality: string }

/** Every word typed must be in the code or the name, in any order. An exact code comes first. */
export function searchCodes(list: RateList, text: string, limit = 20): CodeMatch[] {
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const exact = text.trim().toUpperCase()
  const out: CodeMatch[] = []
  if (list.codes[exact]) out.push({ code: exact, name: list.codes[exact].name, speciality: list.codes[exact].speciality })
  for (const [code, c] of Object.entries(list.codes)) {
    if (out.length >= limit) break
    if (code === exact) continue
    const hay = `${code} ${c.name}`.toLowerCase()
    if (words.every((w) => hay.includes(w))) out.push({ code, name: c.name, speciality: c.speciality })
  }
  return out.slice(0, limit)
}
