/**
 * Team trip: how it works, the option, the team size and the officer's own number, and "Share with team".
 * Sharing makes a link holding only the journeys, rooms and purpose.
 */
import { useState } from 'react'
import { MAX_TEAM, MIN_TEAM, newTeamId, teamTripOf, type Claim } from '../../rules'
import { teamShare } from '../../codec/teamLink'
import { CheckField, SelectField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
}

/** The steps, in plain words, for every officer on the team. */
function TeamHelp() {
  return (
    <details className="team-help">
      <summary>How a team trip works</summary>
      <ol aria-label="Team trip steps">
        <li><strong>One officer starts it.</strong> Tick "This is a team trip", choose how many officers are in the team, and your own officer number (usually 1).</li>
        <li><strong>Enter the trip once.</strong> Add the journeys and the hotel rooms. In each room, tick the officers who stayed in it.</li>
        <li><strong>Send it to the team.</strong> Tap "Share with team", then "Send on WhatsApp" (or "Copy link"). The link carries only the journeys, the rooms and the purpose: no names, pay, fares or ticket numbers.</li>
        <li><strong>Each officer opens the link</strong> on their own phone or computer, picks their officer number and taps "Join team trip". The journeys and their rooms are filled in.</li>
        <li><strong>Each officer adds their own details:</strong> name, designation, pay, class of travel, fare, ticket number, taxi and advance. If something was different for you (for example you came back a day later), change it; the bill marks it "differs from team trip".</li>
        <li><strong>Each officer prints their own bill.</strong> The team ID is printed on every bill, so the office can check the team's bills side by side. If the trip changes, the first officer changes it and taps "Share with team" again.</li>
      </ol>
    </details>
  )
}

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }))

export function TeamPanel({ claim, set }: Props) {
  const team = claim.team
  const [share, setShare] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const start = () => {
    const id = newTeamId()
    set({
      team: { id, size: 2, seat: 1, revision: 0, base: { v: 1, id, revision: 0, size: 2, journeys: [], hotels: [] } },
      hotelStays: claim.hotelStays.map((h) => ({ ...h, seats: [1] })),
    })
  }
  const stop = () => {
    if (!window.confirm('Stop treating this as a team trip? The team ID and the officers ticked in each room are removed. Your own details stay.')) return
    set({ team: undefined, hotelStays: claim.hotelStays.map(({ seats: _s, ...h }) => h) })
    setShare(null)
  }
  const resize = (size: number) => {
    if (!team) return
    const seat = Math.min(team.seat, size)
    set({
      team: { ...team, size, seat },
      hotelStays: claim.hotelStays.map((h) => ({ ...h, seats: [...new Set([seat, ...(h.seats ?? []).filter((n) => n <= size && n !== team.seat)])].sort((a, b) => a - b) })),
    })
  }
  const reseat = (seat: number) => {
    if (!team) return
    // The officer moves to another number: their own rooms move with them.
    set({
      team: { ...team, seat },
      hotelStays: claim.hotelStays.map((h) => ({ ...h, seats: [...new Set((h.seats ?? []).map((n) => (n === team.seat ? seat : n)).concat(seat))].sort((a, b) => a - b) })),
    })
  }

  const shareNow = () => {
    if (!team) return
    const trip = teamTripOf(claim)
    set({ team: { ...team, revision: trip.revision, base: trip } })
    setShare(teamShare(trip, window.location.href))
    setCopied(false)
  }
  const message = (link: string) => `Team trip ${team?.id}: open this link to fill in your own TA bill. ${link}`
  const copy = async (link: string) => {
    try { await navigator.clipboard.writeText(link); setCopied(true) } catch { setCopied(false) }
  }
  const whatsApp = async (link: string) => {
    // Nothing is sent until the officer taps this; the link holds only trip facts.
    if (typeof navigator.share === 'function') {
      try { await navigator.share({ text: message(link) }); return } catch { /* cancelled or not allowed: fall back to WhatsApp */ }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message(link))}`, '_blank', 'noopener')
  }

  return (
    <section aria-labelledby="team-h">
      <h3 id="team-h">Team trip</h3>
      <TeamHelp />
      <CheckField
        label="This is a team trip"
        hint="Two to six officers on the same trip. One officer enters the journeys and rooms once and shares them; each officer then adds only their own details."
        checked={!!team}
        onChange={(v) => (v ? start() : stop())}
      />
      {team && (
        <>
          <p>Team ID <strong>{team.id}</strong></p>
          <div className="grid">
            <SelectField label="Officers in the team" value={String(team.size)} onChange={(v) => resize(Number(v))} options={numbers(MIN_TEAM, MAX_TEAM)} />
            <SelectField label="I am officer number" value={String(team.seat)} onChange={(v) => reseat(Number(v))} options={numbers(1, team.size)} />
          </div>
          <button type="button" onClick={shareNow}>Share with team</button>
          <p className="hint">No names, pay, fares or ticket numbers are in the link: only the journeys, the rooms and the purpose. Share again after changing them.</p>
          {share && (
            <div className="share-box">
              <label>
                Team link
                <input type="text" readOnly value={share} className="select-all" onFocus={(e) => e.target.select()} />
              </label>
              <button type="button" onClick={() => copy(share)}>Copy link</button>
              <button type="button" onClick={() => whatsApp(share)}>Send on WhatsApp</button>
              {copied && <span role="status">Copied</span>}
            </div>
          )}
        </>
      )}
    </section>
  )
}
