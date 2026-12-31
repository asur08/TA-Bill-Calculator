import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { OfficerForm } from './OfficerForm'
import { emptyClaim } from '../claimFactory'
import { readTeam } from '../../codec/teamLink'
import { applyTeamTrip, teamTripOf, validateClaim, type Claim, type HotelStay } from '../../rules'
import { leaderClaim, makeClaim } from '../../rules/fixtures'

let latest: Claim
function Harness({ initial }: { initial?: Claim }) {
  const [claim, setClaim] = useState(initial ?? emptyClaim('2026-02-10', 'TA-T'))
  latest = claim
  return <OfficerForm claim={claim} onChange={setClaim} errors={validateClaim(claim)} />
}
const stay = (o: Partial<HotelStay> = {}): HotelStay => ({ id: 'h1', checkIn: '2026-02-02', checkOut: '2026-02-04', amountPaid: 600000, hotelName: 'Hotel A', city: 'Madurai', billAttached: true, ...o })
const withStay = (o: Partial<HotelStay> = {}, team?: Claim['team']) => ({ ...emptyClaim('2026-02-10', 'TA-T'), hotelStays: [stay(o)], ...(team ? { team } : {}) })
const team = (): NonNullable<Claim['team']> => ({ id: 'T-ABCD-EFGH', size: 3, seat: 1, revision: 0, base: { v: 1, id: 'T-ABCD-EFGH', revision: 0, size: 3, journeys: [], hotels: [] } })

afterEach(() => vi.restoreAllMocks())

describe('team trip option', () => {
  test('ticking "This is a team trip" makes a team with a random ID; you are officer 1 of 2', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByLabelText('This is a team trip'))
    expect(latest.team).toMatchObject({ size: 2, seat: 1, revision: 0 })
    expect(latest.team!.id).toMatch(/^T-\w{4}-\w{4}$/)
    expect(screen.getByText(latest.team!.id)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Officers in the team'), '4')
    await user.selectOptions(screen.getByLabelText('I am officer number'), '3')
    expect(latest.team).toMatchObject({ size: 4, seat: 3 })
  })

  test('unticking it asks first, then removes the team', async () => {
    const user = userEvent.setup()
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    render(<Harness initial={withStay({ seats: [1, 2] }, team())} />)
    await user.click(screen.getByLabelText('This is a team trip'))
    expect(confirm).toHaveBeenCalled()
    expect(latest.team).toBeUndefined()
    expect(latest.hotelStays[0].seats).toBeUndefined()
  })
})

describe('shared hotel room on the form', () => {
  test('bill number, adults on the bill and officers in the room; the share is shown', () => {
    render(<Harness initial={withStay()} />)
    fireEvent.change(screen.getByLabelText('Hotel bill number'), { target: { value: 'HB-12' } })
    fireEvent.change(screen.getByLabelText('Adults on the bill'), { target: { value: '2' } })
    fireEvent.change(screen.getByLabelText('Officers sharing the room (blank if only you)'), { target: { value: '2' } })
    expect(latest.hotelStays[0]).toMatchObject({ billNo: 'HB-12', adultsOnBill: 2, roomOfficers: 2 })
    expect(screen.getByText('Your share: Rs 3,000.00 (1/2 of the bill)')).toBeInTheDocument()
  })

  test('in a team trip, tick who shared the room; you are always ticked', async () => {
    const user = userEvent.setup()
    render(<Harness initial={withStay({ seats: [1] }, team())} />)
    const room = screen.getByRole('group', { name: 'Officers in this room' })
    expect(within(room).getByLabelText('Officer 1 (you)')).toBeChecked()
    expect(within(room).getByLabelText('Officer 1 (you)')).toBeDisabled()
    await user.click(within(room).getByLabelText('Officer 3'))
    expect(latest.hotelStays[0].seats).toEqual([1, 3])
    expect(screen.queryByLabelText('Officers sharing the room (blank if only you)')).toBeNull()
    expect(screen.getByText('Your share: Rs 3,000.00 (1/2 of the bill)')).toBeInTheDocument()
  })

  test('a new hotel stay in a team trip starts with you in the room', async () => {
    const user = userEvent.setup()
    render(<Harness initial={{ ...emptyClaim('2026-02-10', 'TA-T'), team: { ...team(), seat: 2 } }} />)
    await user.click(screen.getByRole('button', { name: 'Add hotel stay' }))
    expect(latest.hotelStays[0].seats).toEqual([2])
  })
})

describe('one ticket for the whole team on the form', () => {
  test('tick it, then enter the total and the officers on it; the share is shown instead of the fare box', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.click(screen.getByLabelText('One ticket for the whole team'))
    expect(screen.queryByLabelText('Fare paid (Rs)')).toBeNull()
    fireEvent.change(screen.getByLabelText('Total fare of the team ticket (Rs)'), { target: { value: '9000' } })
    fireEvent.change(screen.getByLabelText('Officers on the ticket'), { target: { value: '3' } })
    expect(latest.journeys[0].groupTicket).toEqual({ total: 900000, officers: 3 })
    expect(screen.getByText('Your share: Rs 3,000.00 (1/3 of the ticket)')).toBeInTheDocument()
    await user.click(screen.getByLabelText('One ticket for the whole team'))
    expect(latest.journeys[0].groupTicket).toBeUndefined()
  })
})

describe('share with team', () => {
  test('makes a link to this page, with Copy and WhatsApp buttons, and remembers what was shared', async () => {
    const user = userEvent.setup()
    const c = leaderClaim()
    render(<Harness initial={c} />)
    await user.click(screen.getByRole('button', { name: 'Share with team' }))
    const box = screen.getByLabelText('Team link') as HTMLInputElement
    expect(box.value).toContain('#/join/')
    const read = readTeam(box.value)
    expect(read.ok && read.trip).toEqual(teamTripOf(c))
    expect(latest.team!.base).toEqual(teamTripOf(c))
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send on WhatsApp' })).toBeInTheDocument()
    expect(screen.getByText(/No names, pay, fares or ticket numbers are in the link/)).toBeInTheDocument()
  })

  test('WhatsApp without a share sheet opens wa.me in a new tab with the link', async () => {
    const user = userEvent.setup()
    const open = vi.spyOn(window, 'open').mockReturnValue(null)
    render(<Harness initial={leaderClaim()} />)
    await user.click(screen.getByRole('button', { name: 'Share with team' }))
    await user.click(screen.getByRole('button', { name: 'Send on WhatsApp' }))
    const [url, target] = open.mock.calls[0]
    expect(String(url)).toMatch(/^https:\/\/wa\.me\/\?text=/)
    expect(decodeURIComponent(String(url))).toContain('#/join/')
    expect(target).toBe('_blank')
  })
})

describe('differs from team trip', () => {
  test('a journey and a room changed from the team trip carry a badge', () => {
    const trip = teamTripOf(leaderClaim())
    const c = applyTeamTrip(trip, 2, makeClaim({ journeys: [], hotelStays: [], localTaxi: [] }))
    c.journeys[0] = { ...c.journeys[0], arrival: '2026-02-02T14:00' }
    render(<Harness initial={c} />)
    const badges = screen.getAllByText('differs from team trip')
    expect(badges).toHaveLength(1)
    expect(badges[0].closest('fieldset')!.querySelector('legend')!.textContent).toBe('Journey 1')
  })
  test('a class left empty by the team link asks the member to choose', () => {
    const c = applyTeamTrip(teamTripOf(leaderClaim()), 2, makeClaim({ journeys: [], hotelStays: [], localTaxi: [] }))
    render(<Harness initial={c} />)
    const select = screen.getAllByLabelText('Class travelled')[0] as HTMLSelectElement
    expect(select.value).toBe('')
    expect(select.options[0].textContent).toBe('Choose your class')
  })
})

describe('team trip help, and no team file', () => {
  test('the form explains how a team trip works, step by step', async () => {
    render(<Harness />)
    await userEvent.click(screen.getByText('How a team trip works'))
    const steps = screen.getByRole('list', { name: 'Team trip steps' })
    expect(within(steps).getAllByRole('listitem')).toHaveLength(6)
    expect(steps).toHaveTextContent(/Share with team/)
    expect(steps).toHaveTextContent(/Join team trip/)
    expect(steps).toHaveTextContent(/differs from team trip/)
  })

  test('there is no "Open a team file" box and no team file download', async () => {
    render(<Harness />)
    expect(screen.queryByLabelText(/team file/i)).toBeNull()
    await userEvent.click(screen.getByLabelText('This is a team trip'))
    await userEvent.click(screen.getByRole('button', { name: 'Share with team' }))
    expect(screen.queryByRole('button', { name: /team file/i })).toBeNull()
    expect(screen.getByLabelText('Team link')).toBeInTheDocument()
  })
})

