import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { compareWithPrinted, decodeBill, type PrintedSnapshot } from '../../codec/codec'
import { kindFailureMessage, kindOfText } from '../../codec/kindCodec'
import { entryFrom, sameClaimContent, type RegisterEntry } from '../../register/entry'
import { findRegisterOverlaps, findSharedDays } from '../../register/overlap'
import { roomIssues } from '../../register/roomChecks'
import { teamCompare, type TeamGroup } from '../../register/teamCompare'
import { TeamCompareView } from './TeamCompareView'
import type { Register } from '../../register/register'
import { calculateClaim, formatDate, type Claim, type Decision, type Settings } from '../../rules'
import { nowLocal } from '../claimFactory'
import { formatDateTime } from '../format'
import { decodeFailureMessage } from '../messages'
import { readText } from '../readText'
import { ResultView } from '../result/ResultView'
import { DecisionPanel } from './DecisionPanel'
import { DiffTable } from './DiffTable'
import { QrScan } from './QrScan'
import { scanImageFile } from './scanImage'

interface Loaded { claim: Claim; printed: PrintedSnapshot; strippedDecisions: number }

/** For the accounts section: load a bill, recalculate it with this computer's settings, compare, and decide flagged items. */
export function CheckerScreen({ settings, register, active = true }: { settings: Settings; register: Register; /** False while another screen is shown: the camera is switched off. */ active?: boolean }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [message, setMessage] = useState('')
  const [camera, setCamera] = useState(false)
  const [existing, setExisting] = useState<RegisterEntry | null>(null)
  const [team, setTeam] = useState<{ groups: TeamGroup[]; problems: string[]; others: number } | null>(null)
  const [confirm, setConfirm] = useState<{ entry: RegisterEntry; issues: string[] } | null>(null)
  const [saveError, setSaveError] = useState('')

  const load = (text: string) => {
    const other = kindOfText(text)
    if (other === 'ltc' || other === 'medical') {
      setMessage(kindFailureMessage('otherKind', 'tour', other))
      return
    }
    const r = decodeBill(text)
    if (!r.ok) {
      setMessage(decodeFailureMessage(r.reason))
      return
    }
    try {
      calculateClaim(r.payload.claim, settings)
    } catch {
      setMessage(decodeFailureMessage('damaged'))
      return
    }
    setLoaded({ claim: r.payload.claim, printed: r.payload.printed, strippedDecisions: r.payload.strippedDecisions })
    setDecisions({})
    setMessage('')
    setCamera(false)
    setConfirm(null)
    setSaveError('')
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try { load(await readText(file)) } catch { setMessage(decodeFailureMessage('damaged')) }
    try { input.value = '' } catch { /* the next pick still works */ }
  }

  const onPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try {
      load(await scanImageFile(file))
    } catch {
      setMessage('No QR code was found in this picture. Try again, closer and in good light, or open the .tabill file.')
    }
    try { input.value = '' } catch { /* the next pick still works */ }
  }

  const view = useMemo(() => {
    if (!loaded) return null
    const decided: Claim = { ...loaded.claim, decisions: { ...loaded.claim.decisions, ...decisions } }
    const asPrinted = calculateClaim(loaded.claim, settings)
    return {
      decided,
      final: calculateClaim(decided, settings),
      comparison: asPrinted.errors.length > 0 ? null : compareWithPrinted(loaded.printed, asPrinted, settings),
    }
  }, [loaded, decisions, settings])

  useEffect(() => {
    if (!active) setCamera(false)
  }, [active])

  // Is this bill already in the register?
  const claimId = loaded?.claim.claimId
  useEffect(() => {
    setExisting(null)
    if (!claimId) return
    let on = true
    register.get(claimId).then((e) => { if (on) setExisting(e ?? null) }, () => {})
    return () => { on = false }
  }, [claimId, register])

  const sameBill = !!existing && !!loaded && sameClaimContent(existing.claim, loaded.claim)
  const canPass = !!view && view.final.errors.length === 0 && !existing

  const save = async (entry: RegisterEntry) => {
    try {
      await register.add(entry)
      setExisting(entry)
      setConfirm(null)
      setSaveError('')
    } catch {
      setSaveError('Could not save to the register in this browser. Nothing was saved. Private browsing or blocked storage can cause this.')
    }
  }

  const onTeamFiles = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    const bills: { claimId: string; claim: Claim }[] = []
    const problems: string[] = []
    for (const f of files) {
      const r = decodeBill(await readText(f))
      if (r.ok) bills.push({ claimId: r.payload.claim.claimId, claim: r.payload.claim })
      else problems.push(`${f.name}: this file is not a TA bill or is damaged.`)
    }
    setTeam({ groups: teamCompare(bills, settings), problems, others: bills.filter((b) => !b.claim.team).length })
  }

  const startPass = async () => {
    if (!view || view.final.errors.length > 0) return
    setSaveError('')
    try {
      const entry = entryFrom(view.decided, view.final, nowLocal())
      const already = await register.get(entry.claimId)
      if (already) { setExisting(already); return }
      const issues: string[] = []
      const pending = view.final.flags.filter((f) => f.decided === undefined).length
      if (pending > 0) issues.push(`${pending} flagged ${pending === 1 ? 'item is' : 'items are'} still undecided, so the figures are provisional.`)
      const saved = await register.list()
      for (const o of findSharedDays(saved, entry)) {
        issues.push(`This officer's bill ${o.entry.claimId} shares the calendar day ${o.dates.map(formatDate).join(', ')} with this one. Food is paid per calendar day, so check that day is not claimed twice.`)
      }
      for (const o of findRegisterOverlaps(saved, entry)) {
        issues.push(`This officer already has bill ${o.claimId} with overlapping dates (${formatDateTime(o.tourStart)} to ${formatDateTime(o.tourEnd)}).`)
      }
      for (const r of roomIssues([...saved, entry]).filter((x) => x.claimIds.includes(entry.claimId))) {
        issues.push(`${r.message}. Other bills: ${r.claimIds.filter((id) => id !== entry.claimId).join(', ')}.`)
      }
      if (issues.length > 0) setConfirm({ entry, issues })
      else await save(entry)
    } catch {
      setSaveError('Could not save to the register in this browser. Nothing was saved. Private browsing or blocked storage can cause this.')
    }
  }

  return (
    <section>
      <h2>Checker</h2>
      <p>Load a bill by scanning its QR code, or open its .tabill file. The bill is worked out again here and compared with the printed figures.</p>

      <div className="toolbar">
        <button type="button" onClick={() => setCamera((c) => !c)}>Scan with camera</button>
        <label className="file-button">
          Scan from a photo
          <input type="file" accept="image/*" onChange={onPhoto} />
        </label>
        <label className="file-button">
          Open a .tabill file
          <input type="file" accept=".tabill,text/plain" onChange={onFile} />
        </label>
      </div>
      <details className="team-open">
        <summary>Compare a team's bills</summary>
        <p>Open the .tabill files of every officer on a team trip. Bills with the same team ID are shown side by side.</p>
        <label className="file-button">
          Open several .tabill files
          <input type="file" multiple accept=".tabill,text/plain" onChange={onTeamFiles} />
        </label>
        {team && (
          <>
            {team.problems.map((p) => <p key={p} className="error">{p}</p>)}
            {team.others > 0 && <p className="note">{team.others} {team.others === 1 ? 'bill is' : 'bills are'} not from a team trip.</p>}
            {team.groups.length === 0 && <p>No team trip bills among these files.</p>}
            <TeamCompareView groups={team.groups} />
          </>
        )}
      </details>
      {camera && <QrScan onText={load} />}
      {message && <p role="alert" className="error">{message}</p>}

      {loaded && view && (
        <section aria-labelledby="bill-h">
          <h3 id="bill-h">Bill {loaded.claim.claimId} — {loaded.claim.officer.name}</h3>
          {loaded.strippedDecisions > 0 && (
            <p role="alert" className="error">
              This bill carried {loaded.strippedDecisions} {loaded.strippedDecisions === 1 ? 'decision' : 'decisions'} on flagged items. Decisions can only be made here, so they were ignored. Check the figures below.
            </p>
          )}
          {view.comparison && <DiffTable comparison={view.comparison} />}
          <DecisionPanel flags={view.final.flags} onDecide={(id, choice) => setDecisions((d) => ({ ...d, [id]: choice }))} />
          <ResultView claim={view.decided} result={view.final} showActions={false} />

          <section aria-labelledby="pass-h" className="pass">
            <h3 id="pass-h">Pass the bill</h3>
            {existing && sameBill && (
              <p className="ok">
                This bill was passed on {formatDateTime(existing.passedAt)} and is in the register. <a href="#/register">Open the register</a>
              </p>
            )}
            {existing && !sameBill && (
              <p role="alert" className="error">
                A different bill with the claim ID {existing.claimId} was already passed on {formatDateTime(existing.passedAt)}. The officer must start a new claim so that this bill gets its own claim ID.
              </p>
            )}
            {view.final.errors.length > 0 && <p className="error">This bill cannot be passed until its problems are fixed.</p>}
            {confirm && (
              <div role="alertdialog" aria-labelledby="confirm-h" className="banner">
                <p id="confirm-h"><strong>Check before passing</strong></p>
                <ul>{confirm.issues.map((i) => <li key={i}>{i}</li>)}</ul>
                <div className="actions">
                  <button type="button" className="primary" onClick={() => save(confirm.entry)}>Pass anyway</button>
                  <button type="button" onClick={() => setConfirm(null)}>Cancel</button>
                </div>
              </div>
            )}
            {saveError && <p role="alert" className="error">{saveError}</p>}
            {canPass && !confirm && <button type="button" className="primary" onClick={startPass}>Pass bill</button>}
          </section>
        </section>
      )}
    </section>
  )
}
