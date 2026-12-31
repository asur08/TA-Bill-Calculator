/**
 * The checker for LTC and medical bills: open the file, work it out again, compare with the printed figures, decide the
 * flagged items, and pass the bill into that tab's own register. (The TA checker is separate and unchanged.)
 */
import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { compareKind, kindFailureMessage, type KindCodec, type KindName, type KindPrinted } from '../../codec/kindCodec'
import { formatDateTime } from '../../rules'
import type { KindResult } from '../../rules/kinds/common'
import type { Decision } from '../../rules/types'
import type { KindEntryBase, KindStore } from '../../register/kindStore'
import { sameContent } from '../../register/sameContent'
import { nowLocal } from '../claimFactory'
import { readText } from '../readText'
import { KindBill } from './KindBill'
import { KindDecisions } from './KindDecisions'
import { KindDiff } from './KindDiff'

interface Base { claimId: string; decisions: Record<string, Decision>; officer: { name: string } }

export interface KindCheckerProps<C extends Base, E extends KindEntryBase & { claim: C }> {
  kind: Exclude<KindName, 'tour'>
  /** '.ltcbill' */
  ext: string
  /** 'LTC register' */
  registerName: string
  registerHref: string
  codec: KindCodec<C>
  calculate: (c: C) => KindResult
  entryFrom: (c: C, r: KindResult, passedAt: string) => E
  /** Things to look at before passing, given the bills already passed. */
  issuesFor: (saved: E[], entry: E) => string[]
  store: KindStore<E>
  /** How the register stores a claim (e.g. without health details), so a re-opened bill is recognised. */
  asStored?: (c: C) => C
}

const SAVE_FAILED = 'Could not save to the register in this browser. Nothing was saved. Private browsing or blocked storage can cause this.'

export function KindChecker<C extends Base, E extends KindEntryBase & { claim: C }>(p: KindCheckerProps<C, E>) {
  const [loaded, setLoaded] = useState<{ claim: C; printed: KindPrinted; stripped: number } | null>(null)
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [message, setMessage] = useState('')
  const [existing, setExisting] = useState<E | null>(null)
  const [confirm, setConfirm] = useState<{ entry: E; issues: string[] } | null>(null)
  const [saveError, setSaveError] = useState('')

  const load = (text: string) => {
    const r = p.codec.decode(text)
    if (!r.ok) { setMessage(kindFailureMessage(r.reason, p.kind, r.otherKind)); return }
    try { p.calculate(r.payload.claim) } catch { setMessage(kindFailureMessage('damaged', p.kind)); return }
    setLoaded({ claim: r.payload.claim, printed: r.payload.printed, stripped: r.payload.strippedDecisions })
    setDecisions({}); setMessage(''); setConfirm(null); setSaveError('')
  }

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target
    const file = input.files?.[0]
    if (!file) return
    try { load(await readText(file)) } catch { setMessage(kindFailureMessage('damaged', p.kind)) }
    try { input.value = '' } catch { /* the next pick still works */ }
  }

  const view = useMemo(() => {
    if (!loaded) return null
    const decided = { ...loaded.claim, decisions }
    const asPrinted = p.calculate(loaded.claim)
    return { decided, final: p.calculate(decided), comparison: asPrinted.errors.length > 0 ? null : compareKind(loaded.printed, asPrinted) }
  }, [loaded, decisions, p])

  const claimId = loaded?.claim.claimId
  useEffect(() => {
    setExisting(null)
    if (!claimId) return
    let on = true
    p.store.get(claimId).then((e) => { if (on) setExisting(e ?? null) }, () => {})
    return () => { on = false }
  }, [claimId, p.store])

  const sameBill = !!existing && !!loaded && sameContent(existing.claim, (p.asStored ?? ((c: C) => c))(loaded.claim))
  const canPass = !!view && view.final.errors.length === 0 && !existing

  const save = async (entry: E) => {
    try {
      await p.store.add(entry)
      setExisting(entry); setConfirm(null); setSaveError('')
    } catch {
      setSaveError(SAVE_FAILED)
    }
  }

  const startPass = async () => {
    if (!view || view.final.errors.length > 0) return
    setSaveError('')
    try {
      const entry = p.entryFrom(view.decided, view.final, nowLocal())
      const already = await p.store.get(entry.claimId)
      if (already) { setExisting(already); return }
      const issues: string[] = []
      const pending = view.final.flags.filter((f) => f.decided === undefined).length
      if (pending > 0) issues.push(`${pending} flagged ${pending === 1 ? 'item is' : 'items are'} still undecided, so the figures are provisional.`)
      issues.push(...p.issuesFor(await p.store.list(), entry))
      if (issues.length > 0) setConfirm({ entry, issues })
      else await save(entry)
    } catch {
      setSaveError(SAVE_FAILED)
    }
  }

  const article = p.kind === 'ltc' ? 'an' : 'a'
  return (
    <section>
      <h2>Checker</h2>
      <p>Open the {p.ext} file the officer gave with the printed bill. The bill is worked out again here and compared with the printed figures.</p>
      <div className="toolbar">
        <label className="file-button">
          Open {article} {p.ext} file
          <input type="file" accept={`${p.ext},text/plain`} onChange={onFile} />
        </label>
      </div>
      {message && <p role="alert" className="error">{message}</p>}

      {loaded && view && (
        <section aria-labelledby="kind-bill-h">
          <h3 id="kind-bill-h">Bill {loaded.claim.claimId} — {loaded.claim.officer.name}</h3>
          {loaded.stripped > 0 && (
            <p role="alert" className="error">
              This bill carried {loaded.stripped} {loaded.stripped === 1 ? 'decision' : 'decisions'} on flagged items. Decisions can only be made here, so they were ignored. Check the figures below.
            </p>
          )}
          {view.comparison && <KindDiff comparison={view.comparison} />}
          {view.final.errors.length > 0 ? (
            <div role="alert" className="error-box"><ul>{view.final.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul></div>
          ) : (
            <KindBill result={view.final} decisions={<KindDecisions flags={view.final.flags} onDecide={(id, c) => setDecisions((d) => ({ ...d, [id]: c }))} />} />
          )}

          <section aria-labelledby="kind-pass-h" className="pass">
            <h3 id="kind-pass-h">Pass the bill</h3>
            {existing && sameBill && (
              <p className="ok">
                {existing.claimId} is in the {p.registerName} (passed on {formatDateTime(existing.passedAt)}). <a href={p.registerHref}>Open the register</a>
              </p>
            )}
            {existing && !sameBill && (
              <p role="alert" className="error">
                A different bill with the claim ID {existing.claimId} was already passed on {formatDateTime(existing.passedAt)}. The officer must start a new claim so that this bill gets its own claim ID.
              </p>
            )}
            {view.final.errors.length > 0 && <p className="error">This bill cannot be passed until its problems are fixed.</p>}
            {confirm && (
              <div role="alertdialog" aria-labelledby="kind-confirm-h" className="banner">
                <p id="kind-confirm-h"><strong>Check before passing</strong></p>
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
