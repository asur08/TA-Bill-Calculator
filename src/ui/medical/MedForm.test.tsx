import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import App from '../App'
import { MedForm } from './MedForm'
import { emptyMedClaim } from './medFactory'
import { referralClaim, testRateBook } from '../../rules/medical/fixtures'
import type { MedClaim, RateBook } from '../../rules/medical'

function Harness({ start, book = testRateBook() }: { start: MedClaim; book?: RateBook }) {
  const [c, setC] = useState(start)
  return <MedForm claim={c} onChange={setC} showAll={false} book={book} bookEmpty={book.items.length === 0} />
}

describe('the medical form', () => {
  test('has the medical boxes and the entitled ward', () => {
    render(<Harness start={referralClaim()} />)
    for (const l of ['CGHS card number', 'Patient is', "Patient's name", 'Kind of treatment', 'Hospital name', 'City type of the hospital', 'Ward taken', 'Date of admission', 'Date of discharge', 'CGHS referral number', 'Medical advance taken (Rs)']) {
      expect(screen.getByLabelText(l)).toBeInTheDocument()
    }
    expect(screen.getByText('Entitled ward: Private (from basic pay)')).toBeInTheDocument()
    expect(screen.queryByText(/rate list has not been added/)).toBeNull()
  })

  test('the code picker fills the code and the description of a new item', async () => {
    const user = userEvent.setup()
    render(<Harness start={{ ...referralClaim(), items: [] }} />)
    await user.click(screen.getByRole('button', { name: 'Add bill item' }))
    await user.type(screen.getByLabelText('CGHS code or name'), 'chole')
    await user.keyboard('{ArrowDown}{Enter}')
    const item = screen.getByRole('group', { name: 'Bill item 1' })
    expect(within(item).getByLabelText('What it is')).toHaveValue('Laparoscopic cholecystectomy')
    expect(within(item).getByLabelText('CGHS code or name')).toHaveValue('P-101')
  })

  test('room rent has no code picker', async () => {
    const user = userEvent.setup()
    render(<Harness start={{ ...referralClaim(), items: [] }} />)
    await user.click(screen.getByRole('button', { name: 'Add bill item' }))
    await user.selectOptions(screen.getByLabelText('Kind of item'), 'room')
    expect(screen.queryByLabelText('CGHS code or name')).toBeNull()
  })

  test('with no rate list, the form says so', () => {
    render(<Harness start={emptyMedClaim('2026-06-20', 'MED-1')} book={{ ...testRateBook(), items: [] }} />)
    expect(screen.getByRole('note')).toHaveTextContent('The CGHS rate list has not been added yet.')
  })
})

describe('the Medical tab', () => {
  test('a complete claim (no codes, no rate list) is worked out; TA and LTC drafts untouched', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', 'TA')
    localStorage.setItem('ltc.draft', 'LTC')
    const c = referralClaim({ items: referralClaim().items.map((i) => ({ ...i, code: '' })) })
    localStorage.setItem('med.draft', JSON.stringify(c))
    window.location.hash = '#/med'
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Work out the medical bill' }))
    expect(window.location.hash).toBe('#/med/result')
    expect(localStorage.getItem('ta.draft')).toBe('TA')
    expect(localStorage.getItem('ltc.draft')).toBe('LTC')
  })

  test('a claim with boxes missing shows one summary', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/med'
    render(<App />)
    await user.click(await screen.findByRole('button', { name: 'Work out the medical bill' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/before the medical bill can be worked out/)
  })
})

test('the Medical tab has its own checker and register', async () => {
  const user = userEvent.setup()
  window.location.hash = '#/med/checker'
  render(<App />)
  expect(await screen.findByLabelText('Open a .medbill file')).toBeInTheDocument()
  await user.click(screen.getAllByRole('link', { name: 'Register' }).find((a) => a.getAttribute('href') === '#/med/register')!)
  expect(await screen.findByRole('heading', { name: 'Medical register' })).toBeInTheDocument()
})
