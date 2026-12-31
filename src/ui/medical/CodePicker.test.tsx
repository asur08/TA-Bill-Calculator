import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { CodePicker } from './CodePicker'
import { testRateBook } from '../../rules/medical/fixtures'

test('typing lists matches; arrow keys and Enter pick one', async () => {
  const user = userEvent.setup()
  const onPick = vi.fn()
  render(<CodePicker book={testRateBook()} value="" onPick={onPick} label="CGHS code or name" />)
  await user.type(screen.getByLabelText('CGHS code or name'), 'chole')
  const options = screen.getAllByRole('option')
  expect(options.map((o) => o.textContent)).toEqual(['P-101 — Laparoscopic cholecystectomy (Rs 30,000.00)'])
  await user.keyboard('{ArrowDown}{Enter}')
  expect(onPick).toHaveBeenCalledWith(testRateBook().items[0])
  expect(screen.queryByRole('listbox')).toBeNull()
})

test('a click picks; "No code" clears', async () => {
  const user = userEvent.setup()
  const onPick = vi.fn()
  render(<CodePicker book={testRateBook()} value="C-1" onPick={onPick} label="CGHS code or name" />)
  expect(screen.getByLabelText('CGHS code or name')).toHaveValue('C-1')
  await user.clear(screen.getByLabelText('CGHS code or name'))
  await user.type(screen.getByLabelText('CGHS code or name'), 'ultra')
  await user.click(screen.getByRole('option', { name: /I-201/ }))
  expect(onPick).toHaveBeenLastCalledWith(testRateBook().items[2])
  await user.click(screen.getByRole('button', { name: 'No code' }))
  expect(onPick).toHaveBeenLastCalledWith(null)
})
