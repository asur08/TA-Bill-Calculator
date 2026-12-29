/**
 * Team trip: the option, the team size and the officer's own number, and "Share with team".
 * Sharing makes a link (or, when too long, a file) holding only the journeys, rooms and purpose.
 */
import { useState } from 'react'
import { MAX_TEAM, MIN_TEAM, newTeamId, teamTripOf, type Claim } from '../../rules'
import { teamShare, type TeamShare } from '../../codec/teamLink'
import { downloadText } from '../download'
import { readText } from '../readText'
import { CheckField, SelectField } from '../fields'

interface Props {
  claim: Claim
  set: (patch: Partial<Claim>) => void
  /** A team file was opened: the app asks which officer this is, then fills the form. */
  onOpenTeam?: (text: string) => void
}

const numbers = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({ value: String(from + i), label: String(from + i) }))

export function TeamPanel({ claim, set, onOpenTeam }: Props) {
  const team = claim.team
  const [share, setShare] = useState<TeamShare | null>(null)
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
          {share?.kind === 'link' && (
            <div className="share-box">
              <label>
                Team link
                <input type="text" readOnly value={share.link} className="select-all" onFocus={(e) => e.target.select()} />
              </label>
              <button type="button" onClick={() => copy(share.link)}>Copy link</button>
              <button type="button" onClick={() => whatsApp(share.link)}>Send on WhatsApp</button>
              {copied && <span role="status">Copied</span>}
            </div>
          )}
          {share?.kind === 'file' && (
            <div className="share-box">
              <p>The trip is too long for a link. Download the team file and send it to the team; each officer opens it here.</p>
              <button type="button" onClick={() => downloadText(share.fileName, share.text)}>Download team file</button>
            </div>
          )}
        </>
      )}
      {onOpenTeam && (
        <div className="field">
          <label>
            Open a team file (.tabteam)
            <input
              type="file"
              accept=".tabteam,text/plain"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) onOpenTeam(await readText(file))
              }}
            />
          </label>
        </div>
      )}
    </section>
  )
}
