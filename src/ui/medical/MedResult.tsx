import { useMemo } from 'react'
import { medCodec, medFileName, medPrintedOf } from '../../codec/medCodec'
import { formatDate } from '../../rules'
import { calculateMedical, type MedClaim, type RateBook } from '../../rules/medical'
import { downloadText } from '../download'
import { MedBill } from './MedBill'
import { MedPrintable } from './print/MedPrintable'

function printMed(c: MedClaim): void {
  const before = document.title
  const day = c.visit === 'opd' ? c.opdDate : c.admitted
  document.title = ['Medical Bill', c.officer.name.trim(), day ? formatDate(day) : ''].filter(Boolean).join(' - ')
  try { window.print() } finally { document.title = before }
}

export function MedResultScreen({ claim, book, onClear }: { claim: MedClaim; book: RateBook; onClear: () => void }) {
  const result = useMemo(() => calculateMedical(claim, book), [claim, book])
  if (result.errors.length > 0) {
    return (
      <section aria-labelledby="med-result-h">
        <h2 id="med-result-h">Medical bill</h2>
        <div role="alert" className="error-box">
          <p>This medical claim cannot be worked out yet. Please fix:</p>
          <ul>{result.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
        <p><a href="#/med">Back to the medical form</a></p>
      </section>
    )
  }
  const save = () => downloadText(medFileName(claim), medCodec.encode({ v: 1, claim, printed: medPrintedOf(result) }))
  const clear = () => {
    if (window.confirm('Clear this medical claim from this computer? Download the .medbill file first if you still need it.')) onClear()
  }
  return (
    <>
      <section aria-labelledby="med-result-h" className="screen-only">
        <h2 id="med-result-h">Medical bill</h2>
        <MedBill result={result} />
        <p className="hint">Print the bill (or save it as PDF), sign it, and give it to the accounts section with the .medbill file and the papers. They open the file on the Medical Checker.</p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => printMed(claim)}>Print or save as PDF</button>
          <button type="button" onClick={save}>Download .medbill</button>
          <a className="button-link" href="#/med">Back to the medical form</a>
          <button type="button" onClick={clear}>Clear this claim from this computer</button>
        </div>
      </section>
      <MedPrintable claim={claim} result={result} />
    </>
  )
}
