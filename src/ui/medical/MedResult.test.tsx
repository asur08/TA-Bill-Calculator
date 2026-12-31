import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { MedResultScreen } from './MedResult'
import { cghsItem, medClaim, realBook } from '../../rules/medical/fixtures'
import * as download from '../download'

afterEach(() => vi.restoreAllMocks())
const claim = medClaim({ items: [cghsItem('AG001', 6000000), cghsItem('IMAG01U100', 900000)] })

test('the table, the totals with the pending item, the file, and the separate printout', async () => {
  const user = userEvent.setup()
  const spy = vi.spyOn(download, 'downloadText').mockImplementation(() => {})
  const { container } = render(<MedResultScreen claim={claim} book={realBook} onClear={() => {}} />)
  const table = screen.getByRole('table', { name: 'Medical bill lines' })
  expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Bill item', 'CGHS code', 'Amount claimed', 'Rate', 'Amount allowed', 'Reason'])
  expect(within(table).getAllByText('Needs checker decision')).toHaveLength(1)
  const totals = screen.getByRole('list', { name: 'Medical totals' })
  expect(totals).toHaveTextContent('Total claimedRs 69,000.00')
  expect(totals).toHaveTextContent('Total allowedRs 47,700.00 plus 1 item pending (Rs 9,000.00 claimed)')
  expect(totals).toHaveTextContent('DifferenceRs 12,300.00')
  await user.click(screen.getByRole('button', { name: 'Download .medbill' }))
  expect(spy.mock.calls[0][0]).toBe('MED-E2001-2026-06-01.medbill')
  const p = container.querySelector('.med-print')!
  expect(p.textContent).toContain('MEDICAL REIMBURSEMENT CLAIM')
  expect(p.querySelector('img, svg, canvas')).toBeNull()
})

test('Clear this claim asks first', async () => {
  const user = userEvent.setup()
  const onClear = vi.fn()
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<MedResultScreen claim={claim} book={realBook} onClear={onClear} />)
  await user.click(screen.getByRole('button', { name: 'Clear this claim from this computer' }))
  expect(onClear).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Clear this claim from this computer' }))
  expect(onClear).toHaveBeenCalledOnce()
})
