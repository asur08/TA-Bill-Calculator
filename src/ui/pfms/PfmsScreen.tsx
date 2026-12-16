/**
 * The PFMS entry sheet: every value to type into the PFMS e-Claim form, part by part, each with a Copy button.
 * It shows what the calculator allows. Nothing here is sent anywhere; the officer pastes the values into PFMS.
 */
import { useMemo, useState } from 'react'
import { calculateClaim, type Claim, type Settings } from '../../rules'
import { copyText } from '../copy'
import { TextField } from '../fields'
import { pfmsFileName, pfmsSheet, type Item } from './pfmsSheet'

interface Copied { (what: string, text: string): void }

function ItemRow({ group, item, onCopy }: { group: string; item: Item; onCopy: Copied }) {
  return (
    <div className="pfms-item">
      <span className="pfms-label">{item.label}</span>
      <span className="pfms-value">{item.value === '' ? '—' : item.value}</span>
      <button type="button" disabled={item.value === ''} aria-label={`Copy ${group}, ${item.label}`} onClick={() => onCopy(item.label, item.value)}>
        Copy
      </button>
      {item.note && <p className="hint pfms-note">{item.note}</p>}
    </div>
  )
}

function Block({ title, items, warning, onCopy, group }: { title?: string; items: Item[]; warning?: string; onCopy: Copied; group: string }) {
  return (
    <div className="pfms-block">
      {title && <h4>{title}</h4>}
      {warning && <p className="error pfms-warning">{warning}</p>}
      {items.map((it, i) => <ItemRow key={i} group={group} item={it} onCopy={onCopy} />)}
    </div>
  )
}

export function PfmsScreen({ claim, settings }: { claim: Claim; settings: Settings }) {
  const result = useMemo(() => calculateClaim(claim, settings), [claim, settings])
  const sheet = useMemo(() => (result.errors.length > 0 ? null : pfmsSheet(claim, result)), [claim, result])
  const [crn, setCrn] = useState('')
  const [status, setStatus] = useState('')

  if (!sheet) {
    return (
      <section aria-labelledby="pfms-h">
        <h2 id="pfms-h">PFMS entry sheet</h2>
        <div role="alert" className="error-box">
          <p>This claim cannot be worked out yet, so there is nothing to enter in PFMS. Please fix:</p>
          <ul>{result.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
        <p><a href="#/officer">Back to the form</a></p>
      </section>
    )
  }

  const onCopy: Copied = async (what, text) => {
    setStatus((await copyText(text)) ? `Copied ${what}` : 'Could not copy: select the value and copy it by hand')
  }
  const names = sheet.documents.map((d) => ({ ...d, file: pfmsFileName(crn, d.tag) }))
  const groupOf = (title: string) => title

  return (
    <section aria-labelledby="pfms-h" className="pfms">
      <h2 id="pfms-h">PFMS entry sheet</h2>
      <p>
        In PFMS open e-Claim, then RPR-14 TA Bill, then Tour, and fill each part with the values below. Press Copy beside a value, then paste it into PFMS.
        These are the amounts this calculator allows. The names of PFMS's boxes may differ a little from the ones here: they come from a published guide,
        because PFMS needs a login. Nothing on this page is sent anywhere.
      </p>
      <p role="status" className="sr" aria-live="polite">{status}</p>
      {status && <p className="hint" aria-hidden="true">{status}</p>}

      {sheet.provisional > 0 && (
        <div role="status" aria-label="Provisional" className="banner">
          Provisional — {sheet.provisional} {sheet.provisional === 1 ? 'decision' : 'decisions'} pending
          <small>The amounts may change when the sanctioning authority decides. Do not enter this sheet in PFMS yet.</small>
        </div>
      )}

      <h3>Claimant details</h3>
      <Block items={sheet.claimant} onCopy={onCopy} group="Claimant" />
      <p className="hint">{sheet.claimantNote}</p>

      <h3>Claim details</h3>
      <Block items={sheet.advance} onCopy={onCopy} group="Claim" />
      <p className="hint">Reference No.: pick the claim reference number you generated in PFMS (e-Claim, then Generate Claim Reference No.).</p>

      <h3>Journey details</h3>
      {sheet.journeys.map((j, i) => <Block key={i} title={j.title} items={j.items} warning={j.warning} onCopy={onCopy} group={groupOf(j.title)} />)}

      <h3>Date of absence from place of halt</h3>
      <p>{sheet.absenceNote}</p>

      <h3>Daily allowance on tour</h3>
      <h4>Stay in hotel or guest house</h4>
      {sheet.hotels.length === 0 && <p>No hotel stay: nothing to enter.</p>}
      {sheet.hotels.map((h, i) => <Block key={i} title={h.title} items={h.items} onCopy={onCopy} group={groupOf(h.title)} />)}
      <h4>Travelling charges at the camp station (local taxi)</h4>
      {sheet.taxi.length === 0 ? <p>No local taxi: nothing to enter.</p> : <Block items={sheet.taxi} onCopy={onCopy} group="Taxi" />}
      <h4>Food charges</h4>
      <Block items={[{ label: 'Food charges claimed', value: sheet.food.claimed }]} onCopy={onCopy} group="Food" />
      <Block items={sheet.food.days} onCopy={onCopy} group="Food" />
      <Block items={[{ label: 'Total food', value: sheet.food.total }]} onCopy={onCopy} group="Food" />

      <h3>Supporting documents</h3>
      <p className="hint">
        Five slots in PFMS: PDF, up to 2 MB each, file names of 25 characters or fewer, and scanned bills must carry the claim reference number.
        Make the bill's PDF with Download PDF on the result screen.
      </p>
      <TextField
        label="Claim reference number (CRN) from PFMS"
        hint="Generate it in PFMS first. It is only used here, to make the file names; it is not saved."
        value={crn}
        onChange={setCrn}
      />
      <table className="lines" aria-label="PDF files to upload in PFMS">
        <thead><tr><th scope="col">Slot</th><th scope="col">File name</th><th scope="col">What goes in it</th></tr></thead>
        <tbody>
          {names.map((d) => (
            <tr key={d.slot}>
              <td data-label="Slot">{d.slot}</td>
              <td data-label="File name">
                <span>{d.file.name}</span>{' '}
                <button type="button" aria-label={`Copy file name ${d.file.name}`} onClick={() => onCopy('file name', d.file.name)}>Copy</button>
              </td>
              <td data-label="What goes in it"><ul>{d.what.map((w, i) => <li key={i}>{w}</li>)}</ul></td>
            </tr>
          ))}
        </tbody>
      </table>
      {crn.trim() !== '' && names.some((d) => !d.file.ok) && (
        <p className="error">This claim reference number is too long for PFMS's 25-character limit on file names. Shorten the names by hand when you upload.</p>
      )}

      <h3>Totals to match</h3>
      <p className="hint">Before you sign and submit in PFMS, check that PFMS shows these totals. The accounts section compares the PFMS claim with the printed bill.</p>
      <Block items={sheet.totals} onCopy={onCopy} group="Totals" />

      <div className="actions">
        <a className="button-link" href="#/result">Back to the bill</a>
        <a className="button-link" href="#/officer">Back to the form</a>
      </div>
    </section>
  )
}
