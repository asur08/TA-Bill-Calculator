import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test } from 'vitest'
import { MedChecker } from './MedChecker'
import { MedRegister } from './MedRegister'
import { MedResultScreen } from './MedResult'
import { medCodec, medPrintedOf } from '../../codec/medCodec'
import { calculateMedical, type MedClaim } from '../../rules/medical'
import { cghsItem, medClaim, realBook } from '../../rules/medical/fixtures'
import { openKindStore, type KindStore } from '../../register/kindStore'
import type { MedEntry } from '../../register/medEntry'

const handles: KindStore<MedEntry>[] = []
const freshStore = () => { const s = openKindStore<MedEntry>('med-test-' + Math.random().toString(36).slice(2)); handles.push(s); return s }
afterEach(() => { for (const s of handles.splice(0)) s.close() })
const claim = medClaim({ items: [cghsItem('AG001', 6000000), cghsItem('OG002', 3150000, { mode: 'sameSitting' }), cghsItem('IMAG01U100', 900000)] })
const fileOf = (c: MedClaim = claim) => medCodec.encode({ v: 1, claim: c, printed: medPrintedOf(calculateMedical(c, realBook)) })
const open = (t: string) => fireEvent.change(screen.getByLabelText('Open a .medbill file'), { target: { files: [new File([t], 'b.medbill')] } })
const cells = (root: HTMLElement) => within(within(root).getByRole('table', { name: 'Medical bill lines' })).getAllByRole('cell').map((c) => c.textContent)

describe('the medical checker', () => {
  test('shows exactly the officer numbers, decides the pending item and passes the bill', async () => {
    const user = userEvent.setup()
    const officer = render(<MedResultScreen claim={claim} book={realBook} onClear={() => {}} />)
    const officerCells = cells(officer.container)
    officer.unmount()

    const store = freshStore()
    const { container } = render(<MedChecker store={store} book={realBook} />)
    open(fileOf())
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    expect(cells(container)).toEqual(officerCells)

    await user.type(screen.getByLabelText('Amount allowed for Cost of the Simple Mesh (Rs)'), '8000')
    expect(screen.getByRole('list', { name: 'Medical totals' })).toHaveTextContent('Total allowedRs 71,450.00')
    await user.click(screen.getByRole('button', { name: 'Pass bill' }))
    expect(await screen.findByText(/MED-TEST-0001 is in the medical register/)).toBeInTheDocument()
    const saved = await store.get('MED-TEST-0001')
    expect(saved?.totalAllowed).toBe(7145000)
  })

  test('an edited figure, another kind of file, and a damaged file', async () => {
    render(<MedChecker store={freshStore()} book={realBook} />)
    const printed = medPrintedOf(calculateMedical(claim, realBook))
    open(medCodec.encode({ v: 1, claim, printed: { ...printed, totalAllowed: 1 } }))
    expect(await screen.findByRole('heading', { name: 'Differences from the printed bill' })).toBeInTheDocument()
    open('TAB1:abc')
    expect(await screen.findByText('This is a TA bill, not a medical bill. Open it in the TA bill tab.')).toBeInTheDocument()
    open('MED1:%%')
    expect(await screen.findByText('Could not read this bill. The file looks damaged.')).toBeInTheDocument()
  })

  test('the register warns on the same code and date claimed twice', async () => {
    const user = userEvent.setup()
    const store = freshStore()
    const pass = async (c: MedClaim) => {
      const v = render(<MedChecker store={store} book={realBook} />)
      fireEvent.change(within(v.container).getByLabelText('Open a .medbill file'), { target: { files: [new File([fileOf(c)], 'b.medbill')] } })
      await within(v.container).findByText(/differences from the printed bill/i)
      await user.click(within(v.container).getByRole('button', { name: 'Pass bill' }))
      const anyway = await within(v.container).findByRole('button', { name: /Pass anyway|Pass bill/ }).catch(() => null)
      if (anyway && anyway.textContent === 'Pass anyway') await user.click(anyway)
      await within(v.container).findByText(/is in the medical register/)
      v.unmount()
    }
    await pass(medClaim({ claimId: 'M1' }))
    await pass(medClaim({ claimId: 'M2' }))
    render(<MedRegister store={store} />)
    expect(await screen.findByRole('table', { name: 'Passed medical bills' })).toHaveTextContent('M2')
    expect(screen.getByRole('region', { name: 'Medical bills to check' })).toHaveTextContent('R. Pillai: AG001 on 01.06.2026 is claimed in M1 and M2')
  })
})
