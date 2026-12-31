/**
 * The medical checker: open the .medbill file, work it out again with the same code as the officer's screen,
 * compare with the printed figures, decide the items that need a decision, and pass the bill into the medical register.
 */
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { kindFailureMessage, type KindPrinted } from '../../codec/kindCodec'
import { compareMed, medCodec } from '../../codec/medCodec'
import { formatDateTime, rupeesToPaise } from '../../rules'
import { calculateMedical, type MedClaim, type RateBook } from '../../rules/medical'
import type { KindStore } from '../../register/kindStore'
import { medIssuesFor } from '../../register/medChecks'
import { medEntryFrom, type MedEntry } from '../../register/medEntry'
import { sameContent } from '../../register/sameContent'
import { nowLocal } from '../claimFactory'
import { KindDiff } from '../kinds/KindDiff'
import { readText } from '../readText'
import { MedBill } from './MedBill'

const SAVE_FAILED = 'Could not save to the register in this browser. Nothing was saved. Private browsing or blocked storage can cause this.'

export function MedChecker({ store, book }: { store: KindStore<MedEntry>; book: RateBook }) {
  const [loaded, setLoaded] = useState<{ claim: MedClaim; printed: KindPrinted } | null>(null)
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [existing, setExisting] = useState<MedEntry | null>(null)
  const [confirm, setConfirm] = useState<{ entry: MedEntry; issues: string[] } | null>(null)
  const [saveError, setSaveError] = useState('')

  const load = (text: string) => {
    const r = medCodec.decode(text)
    if (!r.ok) { setMessage(kindFailureMessage(r.reason, 'medical', r.otherKind)); setLoaded(null); return }
    setLoaded({ claim: r.payload.claim, printed: r.payload.printed })
    setTyped({}); setMessage(''); setConfirm(null); setSaveError('')
  }
  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try { load(await readText(file)) } catch { setMessage(kindFailureMessage('damaged', 'medical')) }
    try { input.value = '' } catch { /* the next pick still works */ }
  }

  const view = useMemo(() => {
    if (!loaded) return null
    const decisions: Record<string, number> = {}
    for (const [id, v] of Object.entries(typed)) {
      try { if (v.trim() !== '') decisions[id] = rupeesToPaise(v) } catch { /* not a number yet */ }
    }
    const asPrinted = calculateMedical(loaded.claim, book)
    const decided = { ...loaded.claim, decisions }
    return { decided, final: calculateMedical(decided, book), asPrinted, comparison: asPrinted.errors.length > 0 ? null : compareMed(loaded.printed, asPrinted) }
  }, [loaded, typed, book])

  const claimId = loaded?.claim.claimId
  useEffect(() => {
    setExisting(null)
    if (!claimId) return
    let on = true
    store.get(claimId).then((e) => { if (on) setExisting(e ?? null) }, () => {})
    return () => { on = false }
  }, [claimId, store])

  const sameBill = !!existing && !!loaded && sameContent(existing.claim, loaded.claim)
  const canPass = !!view && view.final.errors.length === 0 && !existing

  const save = async (entry: MedEntry) => {
    try { await store.add(entry); setExisting(entry); setConfirm(null); setSaveError('') } catch { setSaveError(SAVE_FAILED) }
  }
  const startPass = async () => {
    if (!view || view.final.errors.length > 0) return
    setSaveError('')
    try {
      const entry = medEntryFrom(view.decided, view.final, nowLocal())
      const already = await store.get(entry.claimId)
      if (already) { setExisting(already); return }
      const issues: string[] = []
      if (view.final.pendingCount > 0) issues.push(`${view.final.pendingCount} ${view.final.pendingCount === 1 ? 'item still needs' : 'items still need'} a decision, so ${view.final.pendingCount === 1 ? 'it is' : 'they are'} not in the total.`)
      issues.push(...medIssuesFor(await store.list(), entry))
      if (issues.length > 0) setConfirm({ entry, issues })
      else await save(entry)
    } catch {
      setSaveError(SAVE_FAILED)
    }
  }

  const pendingIds = new Set(view?.asPrinted.lines.filter((l) => l.pending).map((l) => l.id) ?? [])
  return (
    <section>
      <h2>Checker</h2>
      <p>Open the .medbill file the officer gave with the printed bill. The bill is worked out again here, with the same rate list, and compared with the printed figures.</p>
      <div className="toolbar">
        <label className="file-button">
          Open a .medbill file
          <input type="file" accept=".medbill,text/plain" onChange={onFile} />
        </label>
      </div>
      {message && <p role="alert" className="error">{message}</p>}
      {loaded && view && (
        <section aria-labelledby="med-bill-h">
          <h3 id="med-bill-h">Bill {loaded.claim.claimId} — {loaded.claim.officer.name}</h3>
          {view.comparison && <KindDiff comparison={view.comparison} />}
          {view.final.errors.length > 0 ? (
            <div role="alert" className="error-box"><ul>{view.final.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></div>
          ) : (
            <MedBill result={view.final} amountFor={(l) => !pendingIds.has(l.id) ? undefined : (
              <span className="decide">
                <span className="pending">Needs checker decision</span>
                <input type="text" inputMode="decimal" aria-label={`Amount allowed for ${l.label} (Rs)`} placeholder="Rs"
                  value={typed[l.id] ?? ''} onChange={(e) => setTyped((t) => ({ ...t, [l.id]: e.target.value }))} />
              </span>
            )} />
          )}
          <section aria-labelledby="med-pass-h" className="pass">
            <h3 id="med-pass-h">Pass the bill</h3>
            {existing && sameBill && <p className="ok">{existing.claimId} is in the medical register (passed on {formatDateTime(existing.passedAt)}). <a href="#/med/register">Open the register</a></p>}
            {existing && !sameBill && <p role="alert" className="error">A different bill with the claim ID {existing.claimId} was already passed on {formatDateTime(existing.passedAt)}. The officer must start a new claim so that this bill gets its own claim ID.</p>}
            {confirm && (
              <div role="alertdialog" aria-labelledby="med-confirm-h" className="banner">
                <p id="med-confirm-h"><strong>Check before passing</strong></p>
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
