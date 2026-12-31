import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { MedChecker } from './MedChecker'
import { MedRegister } from './MedRegister'
import { medCodec } from '../../codec/medCodec'
import { ltcCodec } from '../../codec/ltcCodec'
import { printedOf, type KindPrinted } from '../../codec/kindCodec'
import { calculateMedical, type MedClaim } from '../../rules/medical'
import { referralClaim, testRateBook } from '../../rules/medical/fixtures'
import { calculateLtc } from '../../rules/ltc'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'
import { openKindStore, type KindStore } from '../../register/kindStore'
import type { MedEntry } from '../../register/medEntry'

const book = testRateBook()
const handles: KindStore<MedEntry>[] = []
const freshStore = () => { const s = openKindStore<MedEntry>('med-test-' + Math.random().toString(36).slice(2)); handles.push(s); return s }
afterEach(() => { for (const s of handles.splice(0)) s.close() })
const fileOf = (c: MedClaim = referralClaim(), edit: (p: KindPrinted) => KindPrinted = (p) => p, b = book) =>
  medCodec.encode({ v: 1, claim: c, printed: edit(printedOf(calculateMedical(c, b))) })
const open = (t: string) => fireEvent.change(screen.getByLabelText('Open a .medbill file'), { target: { files: [new File([t], 'b.medbill')] } })

describe('the medical checker', () => {
  test('no differences, then passed into the medical register; opened again it is recognised', async () => {
    const user = userEvent.setup()
    const store = freshStore()
    const c = { ...referralClaim(), patient: { ...referralClaim().patient, name: 'QQNAME' } }
    const { unmount } = render(<MedChecker store={store} book={book} />)
    open(fileOf(c))
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Pass bill' }))
    expect(await screen.findByText(/MED-TEST-0001 is in the medical register/)).toBeInTheDocument()
    unmount()
    render(<MedChecker store={store} book={book} />)
    open(fileOf(c))
    expect(await screen.findByText(/MED-TEST-0001 is in the medical register \(passed on/)).toBeInTheDocument()
  })

  test('an edited total; TA and LTC files; a damaged file', async () => {
    render(<MedChecker store={freshStore()} book={book} />)
    open(fileOf(referralClaim(), (p) => ({ ...p, totalAllowed: 1 })))
    expect(await screen.findByRole('heading', { name: 'Differences from the printed bill' })).toBeInTheDocument()
    open(ltcCodec.encode({ v: 1, claim: ltcHomeTownClaim(), printed: printedOf(calculateLtc(ltcHomeTownClaim())) }))
    expect(await screen.findByText('This is an LTC bill, not a medical bill. Open it in the LTC tab.')).toBeInTheDocument()
    open('TAB1:abc')
    expect(await screen.findByText('This is a TA bill, not a medical bill. Open it in the TA bill tab.')).toBeInTheDocument()
    open('MED1:%%')
    expect(await screen.findByText('Could not read this bill. The file looks damaged.')).toBeInTheDocument()
  })

  test('a bill made with another rate list says so', async () => {
    render(<MedChecker store={freshStore()} book={book} />)
    open(fileOf(referralClaim(), (p) => p, { ...book, version: 'older-list' }))
    expect(await screen.findByText(/Rates: the bill used .*CGHS list older-list, this checker has .*CGHS list test-1/)).toBeInTheDocument()
  })
})

test('the medical register screen lists bills and the bills to check', async () => {
  const user = userEvent.setup()
  const store = freshStore()
  render(<MedChecker store={store} book={book} />)
  open(fileOf())
  await user.click(await screen.findByRole('button', { name: 'Pass bill' }))
  await screen.findByText(/is in the medical register/)
  render(<MedRegister store={store} />)
  expect(await screen.findByRole('table', { name: 'Passed medical bills' })).toHaveTextContent('MED-TEST-0001')
})
