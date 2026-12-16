import { useMemo } from 'react'
import { calculateClaim, type Claim, type Settings } from '../../rules'
import { billExport } from '../print/billExport'
import { PrintableBill } from '../print/PrintableBill'
import { ResultView } from './ResultView'

/** The worked-out bill on screen, plus the printable bill that only shows when printing. */
export function ResultScreen({ claim, settings }: { claim: Claim; settings: Settings }) {
  const result = useMemo(() => calculateClaim(claim, settings), [claim, settings])
  const exp = useMemo(() => (result.errors.length > 0 ? null : billExport(claim, result)), [claim, result])
  return (
    <>
      <div className="screen-only">
        <ResultView claim={claim} result={result} />
      </div>
      {exp && <PrintableBill claim={claim} result={result} qrText={exp.fits ? exp.text : null} fileName={exp.fileName} />}
    </>
  )
}
