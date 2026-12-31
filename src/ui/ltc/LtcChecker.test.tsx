import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { LtcChecker } from './LtcChecker'
import { ltcCodec } from '../../codec/ltcCodec'
import { printedOf, type KindPrinted } from '../../codec/kindCodec'
import { encodeBill, snapshotOf } from '../../codec/codec'
import { calculateLtc, type LtcClaim } from '../../rules/ltc'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'
import { calculateClaim, DEFAULT_SETTINGS } from '../../rules'
import { test1Claim } from '../../rules/fixtures'
import { openKindStore, type KindStore } from '../../register/kindStore'
import type { LtcEntry } from '../../register/ltcEntry'

const handles: KindStore<LtcEntry>[] = []
const freshStore = () => { const s = openKindStore<LtcEntry>('ltc-test-' + Math.random().toString(36).slice(2)); handles.push(s); return s }
afterEach(() => { for (const s of handles.splice(0)) s.close() })

const fileOf = (c: LtcClaim = ltcHomeTownClaim(), edit: (p: KindPrinted) => KindPrinted = (p) => p) =>
  ltcCodec.encode({ v: 1, claim: c, printed: edit(printedOf(calculateLtc(c))) })
const open = (text: string) =>
  fireEvent.change(screen.getByLabelText('Open an .ltcbill file'), { target: { files: [new File([text], 'bill.ltcbill')] } })

describe('the LTC checker', () => {
  test('a bill as printed shows no differences', async () => {
    render(<LtcChecker store={freshStore()} />)
    open(fileOf())
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: /LTC-TEST-0001 — R\. Pillai/ })).toBeInTheDocument()
  })

  test('a printed total that was changed shows up', async () => {
    render(<LtcChecker store={freshStore()} />)
    open(fileOf(ltcHomeTownClaim(), (p) => ({ ...p, totalAllowed: p.totalAllowed + 100000 })))
    expect(await screen.findByRole('heading', { name: 'Differences from the printed bill' })).toBeInTheDocument()
  })

  test('TA and medical bills are sent to their own tab; a damaged file says so', async () => {
    render(<LtcChecker store={freshStore()} />)
    open(encodeBill({ v: 1, claim: test1Claim(), printed: snapshotOf(calculateClaim(test1Claim(), DEFAULT_SETTINGS)) }))
    expect(await screen.findByText('This is a TA bill, not an LTC bill. Open it in the TA bill tab.')).toBeInTheDocument()
    open('MED1:abc')
    expect(await screen.findByText('This is a medical bill, not an LTC bill. Open it in the Medical tab.')).toBeInTheDocument()
    open('LTC1:%%%')
    expect(await screen.findByText('Could not read this bill. The file looks damaged.')).toBeInTheDocument()
  })

  test('a flagged item is decided here, and the bill is passed into the LTC register once', async () => {
    const user = userEvent.setup()
    const store = freshStore()
    const c = ltcHomeTownClaim({ earlier: { homeTown: 0, allIndia: 0, homeTownThisHalf: true, encashedDays: 0 } })
    const { unmount } = render(<LtcChecker store={store} />)
    open(fileOf(c))
    await user.click(await screen.findByRole('radio', { name: 'Do not pay' }))
    expect(screen.getAllByText('Rs 0.00').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Pass bill' }))
    expect(await screen.findByText(/LTC-TEST-0001 is in the LTC register/)).toBeInTheDocument()
    const saved = await store.list()
    expect(saved).toHaveLength(1)
    expect(saved[0]).toMatchObject({ claimId: 'LTC-TEST-0001', totalAllowed: 0, block: '2026–2029', decisions: { block: 'restrict' } })
    unmount()
    render(<LtcChecker store={store} />)
    open(fileOf(c))
    expect(await screen.findByText(/is in the LTC register \(passed on /)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Pass bill' })).toBeNull()
  })

  test('a file that carried decisions says they were ignored', async () => {
    render(<LtcChecker store={freshStore()} />)
    open(fileOf(ltcHomeTownClaim({ decisions: { block: 'allow' } })))
    expect(await screen.findByText(/carried 1 decision on flagged items/)).toBeInTheDocument()
  })
})
