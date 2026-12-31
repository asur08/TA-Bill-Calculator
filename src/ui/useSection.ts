import { useCallback, useEffect, useState } from 'react'

/** The three kinds of claim, each in its own tab. */
export type Section = 'ta' | 'ltc' | 'med'
export type KindRoute = 'form' | 'result' | 'checker' | 'register'
const KIND_ROUTES: KindRoute[] = ['form', 'result', 'checker', 'register']

/** '#/ltc' and '#/ltc/form' → ['ltc','form']; '#/med/checker' → ['med','checker']; anything else is the TA tab, which reads its own address. */
export function sectionOf(hash: string): [Section, KindRoute | null] {
  const m = /^#\/(ltc|med)(?:\/([a-z]+))?\/?$/.exec(hash)
  if (!m) return ['ta', null]
  const r = (KIND_ROUTES as string[]).includes(m[2] ?? '') ? (m[2] as KindRoute) : 'form'
  return [m[1] as Section, r]
}

export function useSection(): [Section, KindRoute | null, (s: Section, r?: KindRoute) => void] {
  const [state, setState] = useState(() => sectionOf(window.location.hash))
  useEffect(() => {
    const onChange = () => setState(sectionOf(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const go = useCallback((s: Section, r: KindRoute = 'form') => {
    const hash = s === 'ta' ? '#/officer' : r === 'form' ? `#/${s}` : `#/${s}/${r}`
    setState(sectionOf(hash))
    window.location.hash = hash
  }, [])
  return [state[0], state[1], go]
}
