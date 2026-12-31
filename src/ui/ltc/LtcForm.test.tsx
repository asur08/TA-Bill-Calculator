import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test, vi } from 'vitest'
import App from '../App'
import { LtcForm } from './LtcForm'
import { emptyLtcClaim } from './ltcFactory'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'
import type { LtcClaim } from '../../rules/ltc'

function Harness({ start, spy }: { start: LtcClaim; spy?: (c: LtcClaim) => void }) {
  const [c, setC] = useState(start)
  return <LtcForm claim={c} onChange={(x) => { setC(x); spy?.(x) }} showAll={false} />
}
const level = (c: LtcClaim, payLevel: number): LtcClaim => ({ ...c, officer: { ...c.officer, payLevel } })

describe('the LTC form', () => {
  test('has the LTC boxes, and a new form has one row for the officer', () => {
    render(<Harness start={emptyLtcClaim('2026-05-20', 'LTC-1')} />)
    for (const l of ['Type of LTC', 'Declared home town', 'Leave from', 'Leave to', 'Home town LTCs already used', 'Encash 10 days of earned leave with this LTC', 'LTC advance taken (Rs)', 'Date of submitting the claim']) {
      expect(screen.getByLabelText(l)).toBeInTheDocument()
    }
    expect(screen.queryByLabelText('Place visited')).toBeNull()
    expect(screen.getAllByLabelText('Relation')).toHaveLength(1)
  })

  test('a family member added shows up as a tick on a new journey', async () => {
    const user = userEvent.setup()
    render(<Harness start={emptyLtcClaim('2026-05-20', 'LTC-1')} />)
    await user.click(screen.getByRole('button', { name: 'Add family member' }))
    const names = screen.getAllByLabelText('Name')
    await user.type(names[names.length - 1], 'S. Pillai')
    await user.selectOptions(screen.getAllByLabelText('Relation')[1], 'spouse')
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    const who = screen.getByRole('group', { name: 'Who travelled on this ticket' })
    expect(within(who).getByLabelText('S. Pillai (Spouse)')).toBeInTheDocument()
  })

  test('a parent gets the dependent box', async () => {
    const user = userEvent.setup()
    render(<Harness start={emptyLtcClaim('2026-05-20', 'LTC-1')} />)
    await user.click(screen.getByRole('button', { name: 'Add family member' }))
    expect(screen.queryByLabelText('Dependent on me and living with me')).toBeNull()
    await user.selectOptions(screen.getAllByLabelText('Relation')[1], 'father')
    expect(screen.getByLabelText('Dependent on me and living with me')).toBeInTheDocument()
  })

  test('Level 7 flying is asked the train fare; Level 9 in economy is not', () => {
    const flight = (c: LtcClaim): LtcClaim => ({ ...c, journeys: [{ ...c.journeys[0], mode: 'air', travelClass: 'economy', bookingChannel: 'airline' }] })
    const { unmount } = render(<Harness start={flight(ltcHomeTownClaim())} />)
    expect(screen.getByLabelText('Fare of your entitled class for the same journey (Rs)')).toBeInTheDocument()
    expect(screen.getByText(/AC 2-tier \(2AC\) train fare/)).toBeInTheDocument()
    unmount()
    render(<Harness start={flight(level(ltcHomeTownClaim(), 9))} />)
    expect(screen.queryByLabelText('Fare of your entitled class for the same journey (Rs)')).toBeNull()
  })

  test('Add return journey swaps the places and leaves the date, ticket and fares blank', async () => {
    const user = userEvent.setup()
    const spy = vi.fn()
    const c = ltcHomeTownClaim()
    render(<Harness start={{ ...c, journeys: [c.journeys[0]] }} spy={spy} />)
    await user.click(screen.getByRole('button', { name: 'Add return journey' }))
    const last = spy.mock.calls.at(-1)![0] as LtcClaim
    expect(last.journeys[1]).toMatchObject({ from: 'Madurai', to: 'Kochi', departure: '', ticketNo: '', memberIds: ['m1', 'm2', 'm3'], fare: 0 })
    expect(last.journeys[1].entitledClassFare).toBeUndefined()
  })

  test('the block is shown once a journey has a date', () => {
    render(<Harness start={ltcHomeTownClaim()} />)
    expect(screen.getByText('Block 2026–2029, first half')).toBeInTheDocument()
  })
})

describe('the LTC tab', () => {
  test('a complete claim is worked out on the result screen; the TA draft is untouched', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', '{"untouched":true}')
    localStorage.setItem('ltc.draft', JSON.stringify(ltcHomeTownClaim()))
    window.location.hash = '#/ltc'
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the LTC bill' }))
    expect(window.location.hash).toBe('#/ltc/result')
    expect(localStorage.getItem('ta.draft')).toBe('{"untouched":true}')
  })

  test('a claim with boxes missing shows one summary and stays on the form', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/ltc'
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the LTC bill' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/before the LTC bill can be worked out/)
    expect(window.location.hash).toBe('#/ltc')
  })

  test('Start new LTC claim asks first, then clears the form', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ltc.draft', JSON.stringify(ltcHomeTownClaim()))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    window.location.hash = '#/ltc'
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Start new LTC claim' }))
    expect(confirm.mock.calls[0][0]).toMatch(/Start a new LTC claim\?/)
    expect(JSON.parse(localStorage.getItem('ltc.draft')!).journeys).toEqual([])
    confirm.mockRestore()
  })
})
