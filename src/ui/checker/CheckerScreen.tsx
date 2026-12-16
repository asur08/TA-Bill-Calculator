import { useMemo, useState, type ChangeEvent } from 'react'
import { compareWithPrinted, decodeBill, type PrintedSnapshot } from '../../codec/codec'
import { calculateClaim, type Claim, type Decision, type Settings } from '../../rules'
import { decodeFailureMessage } from '../messages'
import { readText } from '../readText'
import { ResultView } from '../result/ResultView'
import { DecisionPanel } from './DecisionPanel'
import { DiffTable } from './DiffTable'
import { QrScan } from './QrScan'
import { scanImageFile } from './scanImage'

interface Loaded { claim: Claim; printed: PrintedSnapshot }

/** For the accounts section: load a bill, recalculate it with this computer's settings, compare, and decide flagged items. */
export function CheckerScreen({ settings }: { settings: Settings }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const [decisions, setDecisions] = useState<Record<string, Decision>>({})
  const [message, setMessage] = useState('')
  const [camera, setCamera] = useState(false)

  const load = (text: string) => {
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
    setLoaded({ claim: r.payload.claim, printed: r.payload.printed })
    setDecisions({})
    setMessage('')
    setCamera(false)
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
      {camera && <QrScan onText={load} />}
      {message && <p role="alert" className="error">{message}</p>}

      {loaded && view && (
        <section aria-labelledby="bill-h">
          <h3 id="bill-h">Bill {loaded.claim.claimId} — {loaded.claim.officer.name}</h3>
          {view.comparison && <DiffTable comparison={view.comparison} />}
          <DecisionPanel flags={view.final.flags} onDecide={(id, choice) => setDecisions((d) => ({ ...d, [id]: choice }))} />
          <ResultView claim={view.decided} result={view.final} showActions={false} />
        </section>
      )}
    </section>
  )
}
