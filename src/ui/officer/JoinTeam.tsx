/** Opening a team link or file: which officer is this, then the shared part fills the form. */
import { useEffect, useState } from 'react'
import { readTeam } from '../../codec/teamLink'
import type { TeamTrip } from '../../rules'
import { SelectField } from '../fields'

/** Watches the address for #/join/…: reads the trip, then puts #/officer back so a refresh does not open it twice. */
export function useTeamLink(): [TeamTrip | null, string | null, (text: string | null) => void] {
  const [trip, setTrip] = useState<TeamTrip | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const open = (text: string | null) => {
    if (text === null) { setTrip(null); setProblem(null); return }
    const r = readTeam(text)
    if (r.ok) { setTrip(r.trip); setProblem(null) } else { setTrip(null); setProblem('This team link is damaged or incomplete. Ask for it to be shared again.') }
  }
  useEffect(() => {
    const check = () => {
      if (!window.location.hash.startsWith('#/join/')) return
      const text = window.location.hash
      window.history.replaceState(null, '', '#/officer')
      open(text)
    }
    check()
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])
  return [trip, problem, open]
}

export function JoinTeam({ trip, onJoin, onCancel }: { trip: TeamTrip; onJoin: (seat: number) => void; onCancel: () => void }) {
  const [seat, setSeat] = useState(1)
  const rooms = trip.hotels.filter((h) => h.seats.includes(seat)).length
  return (
    <section className="card join" aria-labelledby="join-h">
      <h3 id="join-h">Join a team trip</h3>
      <p>
        You are joining team trip {trip.id} ({trip.size} officers): {trip.journeys.length} {trip.journeys.length === 1 ? 'journey' : 'journeys'} and
        the rooms you were in will be filled in. Then add your own details: class, fare, ticket number, taxi and advance.
      </p>
      <SelectField
        label="Which officer are you?"
        hint="Ask the officer who shared the trip for your number."
        value={String(seat)}
        onChange={(v) => setSeat(Number(v))}
        options={Array.from({ length: trip.size }, (_, i) => ({ value: String(i + 1), label: `Officer ${i + 1}` }))}
      />
      <p className="hint">{rooms === 0 ? 'No room in the trip is marked for this officer.' : `${rooms} ${rooms === 1 ? 'room' : 'rooms'} for this officer.`}</p>
      <div className="actions">
        <button type="button" className="primary" onClick={() => onJoin(seat)}>Join team trip</button>
        <button type="button" onClick={onCancel}>Not now</button>
      </div>
    </section>
  )
}
