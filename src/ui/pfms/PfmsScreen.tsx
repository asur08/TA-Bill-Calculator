/**
 * The PFMS entry sheet: what to enter in the PFMS e-Claim form "RPR-14 TA - Tour", part by part, in that form's own
 * order and words. It shows what the calculator allows. Values are plain text to select and copy by hand (Ctrl+C,
 * Ctrl+V); nothing here is sent anywhere.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { calculateClaim, type Claim, type Settings } from '../../rules'
import { TextField } from '../fields'
import { pfmsFileName, pfmsSheet, type Item } from './pfmsSheet'

function ItemRow({ item }: { item: Item }) {
  return (
    <div className="pfms-item">
      <span className="pfms-label">{item.label}</span>
      <span className="pfms-value">{item.value === '' ? '—' : item.value}</span>
      {item.note && <p className="hint pfms-note">{item.note}</p>}
    </div>
  )
}

function Block({ title, items, warning }: { title?: string; items: Item[]; warning?: string }) {
  return (
    <div className="pfms-block">
      {title && <h4>{title}</h4>}
      {warning && <p className="error pfms-warning">{warning}</p>}
      {items.map((it, i) => <ItemRow key={i} item={it} />)}
    </div>
  )
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pfms-part">
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function PfmsScreen({ claim, settings }: { claim: Claim; settings: Settings }) {
  const result = useMemo(() => calculateClaim(claim, settings), [claim, settings])
  const sheet = useMemo(() => (result.errors.length > 0 ? null : pfmsSheet(claim, result)), [claim, result])
  const [crn, setCrn] = useState('')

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

  const names = sheet.documents.map((d) => ({ ...d, file: pfmsFileName(crn, d.tag) }))

  return (
    <section aria-labelledby="pfms-h" className="pfms">
      <h2 id="pfms-h">PFMS entry sheet</h2>
      <p>
        In PFMS open e-Claim, then RPR-14 TA Bill, then Tour. This sheet follows that form, part by part. To enter a value, select the value and copy it
        with Ctrl+C, then paste it into PFMS with Ctrl+V. These are the amounts this calculator allows. Nothing on this page is sent anywhere.
      </p>

      {sheet.provisional > 0 && (
        <div role="status" aria-label="Provisional" className="banner">
          Provisional — {sheet.provisional} {sheet.provisional === 1 ? 'decision' : 'decisions'} pending
          <small>The amounts may change when the sanctioning authority decides. Do not enter this sheet in PFMS yet.</small>
        </div>
      )}

      <Part title="Claimant Details">
        <Block items={sheet.claimant} />
        <p className="hint">{sheet.claimantNote}</p>
      </Part>

      <Part title="Claim Details">
        <Block items={sheet.claim} />
      </Part>

      <Part title="Journey Details">
        <Block items={[sheet.journeys.performed]} />
        <p className="hint">The rows below are what PFMS asks for once this is Yes. PFMS's own labels for them may differ a little.</p>
        {sheet.journeys.rows.map((j, i) => <Block key={i} title={j.title} items={j.items} warning={j.warning} />)}
        <Block items={[sheet.journeys.byRoadRail]} />
        {sheet.journeys.railRows.map((r, i) => <Block key={i} title={r.title} items={r.items} />)}
      </Part>

      <Part title="Date Of Absence From Place Of Halt On Account Of">
        <Block items={sheet.absence} />
        <Block items={[sheet.freeBoard]} />
      </Part>

      <Part title="Daily Allowance On Tour">
        <Block items={[sheet.hotel.has]} />
        {sheet.hotel.stays.map((h, i) => <Block key={i} title={h.title} items={h.items} />)}
        <Block items={[sheet.camp.has]} />
        {sheet.camp.days.length > 0 && <Block title="Local taxi, one line a day" items={sheet.camp.days} />}
        <Block items={[sheet.food.has]} />
        {sheet.food.days.length > 0 && <Block title="Food, one line a day" items={[...sheet.food.days, sheet.food.total]} />}
      </Part>

      <Part title="Uploaded Supporting Document Checklist">
        <p className="hint">Tick these boxes in PFMS as shown here.</p>
        <ul className="pfms-list" aria-label="Supporting document checklist">
          {sheet.checklist.map((c, i) => (
            <li key={i}>
              <strong>{c.tick ? 'Tick' : 'Leave blank'}</strong> — {c.label}
              <span className="hint pfms-note"> {c.why}</span>
            </li>
          ))}
        </ul>
      </Part>

      <Part title="Certifications">
        <p className="hint">Read each statement and tick the ones that are true for you. These are your own declarations, so this app does not tick them for you.</p>
        <ul className="pfms-list" aria-label="Certifications">
          {sheet.certifications.map((c, i) => (
            <li key={i}>{c.text}{c.required && <strong> (required)</strong>}</li>
          ))}
        </ul>
      </Part>

      <Part title="Supporting Documents">
        <p className="hint">
          Five rows in PFMS: type the description, then upload the PDF. PDF, up to 2 MB each, file names of 25 characters or fewer, and scanned bills must carry
          the claim reference number. Make the bill's PDF with Download PDF on the result screen.
        </p>
        <TextField
          label="Claim reference number (CRN) from PFMS"
          hint="Generate it in PFMS first. It is only used here, to make the file names; it is not saved."
          value={crn}
          onChange={setCrn}
        />
        <table className="lines" aria-label="PDF files to upload in PFMS">
          <thead><tr><th scope="col">Sr. No.</th><th scope="col">Document Description</th><th scope="col">File name</th><th scope="col">What goes in it</th></tr></thead>
          <tbody>
            {names.map((d) => (
              <tr key={d.slot}>
                <td data-label="Sr. No.">{d.slot}</td>
                <td data-label="Document Description"><span className="pfms-value">{d.description}</span></td>
                <td data-label="File name"><span className="pfms-value">{d.file.name}</span></td>
                <td data-label="What goes in it"><ul>{d.what.map((w, i) => <li key={i}>{w}</li>)}</ul></td>
              </tr>
            ))}
          </tbody>
        </table>
        {crn.trim() !== '' && names.some((d) => !d.file.ok) && (
          <p className="error">This claim reference number is too long for PFMS's 25-character limit on file names. Shorten the names by hand when you upload.</p>
        )}
      </Part>

      <Part title="Totals to match">
        <p className="hint">Before you click Save &amp; Submit For DSC, check that PFMS shows these totals. The accounts section compares the PFMS claim with the printed bill.</p>
        <Block items={sheet.totals} />
      </Part>

      <div className="actions">
        <a className="button-link" href="#/result">Back to the bill</a>
        <a className="button-link" href="#/officer">Back to the form</a>
      </div>
    </section>
  )
}
