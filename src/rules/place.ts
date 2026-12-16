/**
 * Place names as people type them. The app knows a stay away has ended when a journey arrives at headquarters, so
 * "Kochi", "kochi." and " KOCHI " must be the same place, and "Kochi city" or "Cochin" should be pointed out.
 */

/** Lower case, with punctuation turned into spaces and runs of spaces made one. */
function normal(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** The same place, ignoring case, spaces and punctuation. Two blank names are not a place. */
export function samePlace(a: string, b: string): boolean {
  const na = normal(a)
  return na !== '' && na === normal(b)
}

/** Edits (letters added, dropped or changed) needed to turn one word into the other. */
function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[b.length]
}

/** Does one list of words contain the other, in order and side by side? */
function containsWords(longer: string[], shorter: string[]): boolean {
  for (let i = 0; i + shorter.length <= longer.length; i++) {
    if (shorter.every((w, k) => longer[i + k] === w)) return true
  }
  return false
}

/**
 * Written differently, but probably meant to be the same place: one name holds the other as whole words
 * ("Kochi city", "Kaloor, Kochi"), or they differ by a slip of one or two letters ("Kochin", "Cochin", "Kohci").
 * Names of 3 letters or fewer must match a whole word, so "Goa" is not "Gaya".
 */
export function looksLikePlace(place: string, other: string): boolean {
  const a = normal(place)
  const b = normal(other)
  if (a === '' || b === '' || a === b) return false
  const wa = a.split(' ')
  const wb = b.split(' ')
  if (containsWords(wa, wb) || containsWords(wb, wa)) return true
  const shorter = Math.min(a.length, b.length)
  if (shorter < 4) return false
  return editDistance(a, b) <= (shorter >= 5 ? 2 : 1)
}
