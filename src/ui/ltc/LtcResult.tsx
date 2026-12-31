import { useMemo } from 'react'
import { printedOf } from '../../codec/kindCodec'
import { ltcCodec, ltcFileName } from '../../codec/ltcCodec'
import { calculateLtc, type LtcClaim } from '../../rules/ltc'
import { downloadText } from '../download'
import { KindBill } from '../kinds/KindBill'
import { LtcPrintable } from './print/LtcPrintable'
import { ltcPrintTitle } from './print/ltcForm'

function printLtc(c: LtcClaim): void {
  const before = document.title
  document.title = ltcPrintTitle(c)
  try { window.print() } finally { document.title = before }
}

/** The worked-out LTC bill, the buttons to print it and save the .ltcbill file, and the printout (shown only on paper). */
export function LtcResultScreen({ claim }: { claim: LtcClaim }) {
  const result = useMemo(() => calculateLtc(claim), [claim])
  if (result.errors.length > 0) {
    return (
      <section aria-labelledby="ltc-result-h">
        <h2 id="ltc-result-h">LTC bill</h2>
        <div role="alert" className="error-box">
          <p>This LTC claim cannot be worked out yet. Please fix:</p>
          <ul>{result.errors.map((e, i) => <li key={i}>{e.message}</li>)}</ul>
        </div>
        <p><a href="#/ltc">Back to the LTC form</a></p>
      </section>
    )
  }
  const save = () => downloadText(ltcFileName(claim), ltcCodec.encode({ v: 1, claim, printed: printedOf(result) }))
  return (
    <>
      <section aria-labelledby="ltc-result-h" className="screen-only">
        <h2 id="ltc-result-h">LTC bill</h2>
        <KindBill result={result} />
        <p className="hint">
          Print the bill (or save it as PDF), sign it, and give it to the accounts section with the .ltcbill file. They open the file on the LTC Checker.
        </p>
        <div className="actions">
          <button type="button" className="primary" onClick={() => printLtc(claim)}>Print or save as PDF</button>
          <button type="button" onClick={save}>Download .ltcbill</button>
          <a className="button-link" href="#/ltc">Back to the LTC form</a>
        </div>
      </section>
      <LtcPrintable claim={claim} result={result} />
    </>
  )
}
