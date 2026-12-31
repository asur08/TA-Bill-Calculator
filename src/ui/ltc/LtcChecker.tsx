import { ltcCodec } from '../../codec/ltcCodec'
import { calculateLtc } from '../../rules/ltc'
import { ltcEntryFrom, type LtcEntry } from '../../register/ltcEntry'
import { ltcIssuesFor } from '../../register/ltcChecks'
import type { KindStore } from '../../register/kindStore'
import { KindChecker } from '../kinds/KindChecker'

export function LtcChecker({ store }: { store: KindStore<LtcEntry> }) {
  return (
    <KindChecker kind="ltc" ext=".ltcbill" registerName="LTC register" registerHref="#/ltc/register" codec={ltcCodec}
      calculate={calculateLtc} entryFrom={ltcEntryFrom} issuesFor={ltcIssuesFor} store={store} />
  )
}
