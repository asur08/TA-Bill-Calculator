import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import { MedForm } from './MedForm'
import { emptyMedClaim } from './medFactory'
import { medClaim, realBook } from '../../rules/medical/fixtures'
import type { MedClaim } from '../../rules/medical'

function Harness({ start }: { start: MedClaim }) {
  const [c, setC] = useState(start)
  return <><MedForm claim={c} onChange={setC} showAll={false} book={realBook} /><output data-testid="claim">{JSON.stringify(c)}</output></>
}
const claimNow = () => JSON.parse(screen.getByTestId('claim').textContent!) as MedClaim

describe('the medical form', () => {
  test('has the boxes, no patient name and no illness, and shows the entitled ward', () => {
    render(<Harness start={medClaim()} />)
    for (const l of ['Scheme', 'CGHS card number', 'Patient', 'Hospital type', 'Hospital name', 'City for rates', 'Admitted or OPD', 'Date of admission', 'Date of discharge', 'Ward stayed in']) {
      expect(screen.getByLabelText(l)).toBeInTheDocument()
    }
    expect(screen.queryByLabelText(/patient's name|diagnosis|illness/i)).toBeNull()
    expect(screen.getByText('Entitled ward: Semi-private (basic pay up to Rs 50,500)')).toBeInTheDocument()
  })

  test('the city list has only cities with loaded rates; any other city gets the message', async () => {
    const user = userEvent.setup()
    render(<Harness start={medClaim()} />)
    const city = screen.getByLabelText('City for rates')
    expect(within(city).getAllByRole('option').map((o) => o.textContent)).toEqual(['Choose…', 'Kochi', 'Thiruvananthapuram', 'Another city'])
    await user.selectOptions(city, 'Another city')
    expect(screen.getByText('Rates for this city are not loaded yet. Ask your accounts section.')).toBeInTheDocument()
  })

  test('find a CGHS code by name; the item gets the code', async () => {
    const user = userEvent.setup()
    render(<Harness start={{ ...medClaim(), items: [] }} />)
    await user.click(screen.getByRole('button', { name: 'Add CGHS item' }))
    const item = screen.getByRole('group', { name: 'Bill item 1' })
    await user.type(within(item).getByLabelText('Find CGHS code or name'), 'oesophagus atresia')
    await user.click(within(item).getByRole('option', { name: /AG001/ }))
    expect(claimNow().items[0]).toMatchObject({ kind: 'cghs', code: 'AG001' })
    expect(within(item).getByText('AG001 — Atresia of Oesophagus and Tracheo Oesophageal Fistula')).toBeInTheDocument()
    await user.selectOptions(within(item).getByLabelText('How it was done'), 'sameSitting')
    expect(claimNow().items[0].mode).toBe('sameSitting')
  })

  test('free-entry lines say they go to the checker', async () => {
    const user = userEvent.setup()
    render(<Harness start={{ ...medClaim(), items: [] }} />)
    await user.click(screen.getByRole('button', { name: 'Add other item (medicines, implants…)' }))
    const item = screen.getByRole('group', { name: 'Bill item 1' })
    expect(within(item).getByText('The checker decides this item.')).toBeInTheDocument()
    await user.selectOptions(within(item).getByLabelText('Kind of item'), 'implant')
    expect(claimNow().items[0].kind).toBe('implant')
  })

  test('OPD asks for the visit date only; the rate list follows the date', async () => {
    const user = userEvent.setup()
    render(<Harness start={emptyMedClaim('2026-06-20', 'MED-1', realBook)} />)
    await user.selectOptions(screen.getByLabelText('Admitted or OPD'), 'opd')
    expect(screen.queryByLabelText('Date of admission')).toBeNull()
    expect(screen.getByLabelText('Date of OPD visit')).toBeInTheDocument()
    expect(claimNow().rateListDate).toBe('2025-10-13')
  })
})
