import { useCallback, useEffect, useState } from 'react'

export const ROUTES = ['officer', 'result', 'pfms', 'checker', 'register', 'settings'] as const
export type Route = (typeof ROUTES)[number]

function read(): Route {
  const name = window.location.hash.replace(/^#\/?/, '')
  return (ROUTES as readonly string[]).includes(name) ? (name as Route) : 'officer'
}

/** The screen named in the address (#/checker …); anything unknown is the officer form. */
export function useHashRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const onChange = () => setRoute(read())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  const navigate = useCallback((r: Route) => {
    setRoute(r)
    window.location.hash = `#/${r}`
  }, [])
  return [route, navigate]
}
