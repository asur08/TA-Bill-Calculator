import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { MedResultScreen } from './MedResult'
import { referralClaim, testRateBook } from '../../rules/medical/fixtures'
import * as download from '../download'

afterEach(() => vi.restoreAllMocks())

test('shows the bill, downloads a .medbill file, and has no picture', async () => {
  const user = userEvent.setup()
  const spy = vi.spyOn(download, 'downloadText').mockImplementation(() => {})
  const { container } = render(<MedResultScreen claim={referralClaim()} book={testRateBook()} onClear={() => {}} />)
  expect(screen.getAllByText('Rs 32,481.00').length).toBeGreaterThan(0)
  await user.click(screen.getByRole('button', { name: 'Download .medbill' }))
  expect(spy.mock.calls[0][0]).toBe('MED-E2001-2026-06-01.medbill')
  expect(spy.mock.calls[0][1].startsWith('MED1:')).toBe(true)
  const p = container.querySelector('.med-print')!
  expect(p.textContent).toContain('MEDICAL REIMBURSEMENT CLAIM (CGHS)')
  expect(p.querySelector('img, svg')).toBeNull()
})

test('Clear this claim asks first', async () => {
  const user = userEvent.setup()
  const onClear = vi.fn()
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  render(<MedResultScreen claim={referralClaim()} book={testRateBook()} onClear={onClear} />)
  await user.click(screen.getByRole('button', { name: 'Clear this claim from this computer' }))
  expect(onClear).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Clear this claim from this computer' }))
  expect(onClear).toHaveBeenCalledOnce()
  expect(confirm.mock.calls[0][0]).toMatch(/Clear this medical claim/)
})
