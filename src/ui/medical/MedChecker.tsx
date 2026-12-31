import { useCallback } from 'react'
import { medCodec } from '../../codec/medCodec'
import { calculateMedical, type MedClaim, type RateBook } from '../../rules/medical'
import type { KindStore } from '../../register/kindStore'
import { medIssuesFor } from '../../register/medChecks'
import { medEntryFrom, withoutHealthDetails, type MedEntry } from '../../register/medEntry'
import { KindChecker } from '../kinds/KindChecker'

/** The medical checker: works the bill out again with this computer's CGHS rate list; a different list is named. */
export function MedChecker({ store, book }: { store: KindStore<MedEntry>; book: RateBook }) {
  const calculate = useCallback((c: MedClaim) => calculateMedical(c, book), [book])
  return (
    <KindChecker kind="medical" ext=".medbill" registerName="medical register" registerHref="#/med/register" codec={medCodec}
      calculate={calculate} entryFrom={medEntryFrom} issuesFor={medIssuesFor} store={store} asStored={withoutHealthDetails} />
  )
}
