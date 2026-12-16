import { encodeBill, qrFit, snapshotOf, tabillFileName } from '../../codec/codec'
import type { Claim, ClaimResult } from '../../rules'

export interface BillExport {
  /** The text for the QR code and for the .tabill file. */
  text: string
  /** Does it fit one QR code within the office's size limit? */
  fits: boolean
  fileName: string
}

export function billExport(claim: Claim, result: ClaimResult): BillExport {
  const text = encodeBill({ v: 1, claim, printed: snapshotOf(result) })
  return { text, fits: qrFit(text, result.settingsUsed.qrMaxVersion).fits, fileName: tabillFileName(claim) }
}
