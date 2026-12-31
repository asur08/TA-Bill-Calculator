import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, describe, expect, test } from 'vitest'
import { OfficerForm } from './OfficerForm'
import { resetFormationCache } from './useFormation'
import { emptyClaim } from '../claimFactory'
import { validateClaim, type Claim } from '../../rules'

let latest: Claim
function Harness({ initial, showAll = false }: { initial?: Claim; showAll?: boolean }) {
  const [claim, setClaim] = useState(initial ?? emptyClaim('2026-02-10', 'TA-T'))
  latest = claim
  return <OfficerForm claim={claim} onChange={setClaim} errors={validateClaim(claim)} showAll={showAll} />
}
const setLevel = (user: ReturnType<typeof userEvent.setup>, level: string) => user.selectOptions(screen.getByLabelText('Pay level'), level)
const change = (label: string | RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('officer details', () => {
  test('name, employee ID and headquarters go into the claim', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Name'), 'A. Nair')
    await user.type(screen.getByLabelText('Employee ID (optional)'), 'E1001')
    await user.type(screen.getByLabelText('Headquarters'), 'Kochi')
    expect(latest.officer).toMatchObject({ name: 'A. Nair', employeeId: 'E1001', headquarters: 'Kochi' })
  })

  test('headquarters has a hint to type the town, not the office name', () => {
    render(<Harness />)
    const box = screen.getByLabelText('Headquarters')
    const hint = document.getElementById(box.getAttribute('aria-describedby')!.split(' ')[0])
    expect(hint).toHaveTextContent('Type the town, for example "Kochi", not the office name. Write it the same way in the journeys: that is how the app knows you are back at headquarters.')
  })

  test('designation is a drop-down of the office list, then "Other"', () => {
    render(<Harness />)
    const names = within(screen.getByLabelText('Designation')).getAllByRole('option').map((o) => o.textContent)
    expect(names[0]).toBe('Choose')
    expect(names.slice(1, 4)).toEqual(['Additional Director General', 'Additional Director', 'Joint Director'])
    expect(names).toHaveLength(1 + 14 + 1)
    expect(names.at(-1)).toBe('Other (type it)')
  })

  test('picking a designation fills its pay level and the first pay step; the officer then picks their own step', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Intelligence Officer')
    expect(latest.officer).toMatchObject({ designation: 'Intelligence Officer', payLevel: 7, basicPay: 4490000 })
    expect(screen.getByLabelText('Pay level')).toHaveValue('7')
    const steps = within(screen.getByLabelText('Basic pay (Rs)')).getAllByRole('option').map((o) => o.textContent)
    expect(steps.slice(0, 3)).toEqual(['Rs 44,900', 'Rs 46,200', 'Rs 47,600'])
    expect(steps).toHaveLength(40)
    await user.selectOptions(screen.getByLabelText('Basic pay (Rs)'), 'Rs 56,900')
    expect(latest.officer.basicPay).toBe(5690000)
  })

  test('Senior Intelligence Officer: Level 8 with a note that seniors are on Level 9; moving to Level 9 moves basic pay onto its steps', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Senior Intelligence Officer')
    expect(latest.officer).toMatchObject({ payLevel: 8, basicPay: 4760000 })
    expect(screen.getByText(/Level 9 for senior officers/)).toBeInTheDocument()
    await setLevel(user, '9')
    expect(latest.officer).toMatchObject({ payLevel: 9, basicPay: 5310000 })
    await user.selectOptions(screen.getByLabelText('Designation'), 'Additional Assistant Director')
    expect(latest.officer.payLevel).toBe(8)
    expect(screen.getByText(/old name of Senior Intelligence Officer/)).toBeInTheDocument()
  })

  test('changing designation keeps the basic pay when it is also a step of the new level', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Intelligence Officer')
    await user.selectOptions(screen.getByLabelText('Basic pay (Rs)'), 'Rs 49,000')
    await user.selectOptions(screen.getByLabelText('Designation'), 'Senior Intelligence Officer')
    expect(latest.officer).toMatchObject({ payLevel: 8, basicPay: 4900000 })
  })

  test('Executive Assistant fills Level 6 and Head Havaldar Level 2, with no "to be confirmed" note', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Executive Assistant')
    expect(latest.officer.payLevel).toBe(6)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Head Havaldar')
    expect(latest.officer.payLevel).toBe(2)
    expect(screen.queryByText(/to be confirmed/)).toBeNull()
  })

  test('"Other": the officer types the designation and picks the level by hand', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.queryByLabelText('Designation (type it)')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Designation'), 'Other (type it)')
    await user.type(screen.getByLabelText('Designation (type it)'), 'Ranger')
    expect(latest.officer.designation).toBe('Ranger')
    expect(screen.getByLabelText('Designation')).toHaveValue('other')
    await setLevel(user, '8')
    expect(latest.officer).toMatchObject({ payLevel: 8, basicPay: 4760000 })
  })

  test('a saved claim with a designation not on the list, and a basic pay that is not a step, opens unchanged', () => {
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.officer = { ...c.officer, designation: 'Ranger', payLevel: 7, basicPay: 5610000 }
    render(<Harness initial={c} />)
    expect(screen.getByLabelText('Designation')).toHaveValue('other')
    expect(screen.getByLabelText('Designation (type it)')).toHaveValue('Ranger')
    expect(screen.getByLabelText('Basic pay (Rs)')).toHaveValue('5610000')
    expect(screen.getByRole('option', { name: 'Rs 56,100 (not a pay step of Level 7)' })).toBeInTheDocument()
    expect(latest.officer.basicPay).toBe(5610000)
  })

  test('pay level is a drop-down from 1 to 18', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const select = screen.getByLabelText('Pay level')
    expect(within(select).getAllByRole('option').map((o) => o.textContent)).toEqual(Array.from({ length: 18 }, (_, i) => String(i + 1)))
    await setLevel(user, '12')
    expect(latest.officer.payLevel).toBe(12)
  })
})

describe('journeys', () => {
  test('adding a journey shows its fields', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.queryByLabelText('From')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    for (const label of ['From', 'To', 'Mode of travel', 'Class travelled', 'Scheduled departure', 'Scheduled arrival', 'Fare paid (Rs)', 'Ticket or PNR number']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument()
    }
    expect(latest.journeys).toHaveLength(1)
  })

  test('the first journey starts from headquarters, the next from where the last one ended', async () => {
    const user = userEvent.setup()
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.officer.headquarters = 'Kochi'
    render(<Harness initial={c} />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(latest.journeys[0].from).toBe('Kochi')
    fireEvent.change(screen.getAllByLabelText('To')[0], { target: { value: 'Bengaluru' } })
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(latest.journeys[1].from).toBe('Bengaluru')
  })

  test('From and To suggest headquarters and the places already used', async () => {
    const user = userEvent.setup()
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.officer.headquarters = 'Kochi'
    render(<Harness initial={c} />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'Bengaluru' } })
    const listId = screen.getByLabelText('To').getAttribute('list')
    expect(listId).toBeTruthy()
    expect(screen.getByLabelText('From').getAttribute('list')).toBe(listId)
    const options = [...document.getElementById(listId!)!.querySelectorAll('option')].map((o) => o.getAttribute('value'))
    expect(options).toEqual(['Kochi', 'Bengaluru'])
  })

  test('a place that looks like headquarters but is written differently gets a note under the box', async () => {
    const user = userEvent.setup()
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.officer.headquarters = 'Kochi'
    render(<Harness initial={c} />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'Kochi city' } })
    expect(screen.getByText('This looks like headquarters but is written differently. If it is headquarters, write "Kochi" exactly.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('To'), { target: { value: 'kochi' } })
    expect(screen.queryByText(/looks like headquarters/)).toBeNull()
  })

  test('a journey can be removed', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.click(screen.getByRole('button', { name: 'Remove journey 1' }))
    expect(latest.journeys).toEqual([])
  })

  test('money boxes take rupees and store paise', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    const fare = screen.getByLabelText('Fare paid (Rs)')
    await user.type(fare, '1200.50')
    expect(latest.journeys[0].farePaid).toBe(120050)
    await user.clear(fare)
    expect(latest.journeys[0].farePaid).toBe(0)
    await user.type(fare, '12abc')
    expect(fare).toHaveValue('12')
    expect(latest.journeys[0].farePaid).toBe(1200)
  })

  test('date and time boxes store the scheduled times', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    change('Scheduled departure', '2026-01-18T14:00')
    change('Scheduled arrival', '2026-01-19T06:00')
    expect(latest.journeys[0]).toMatchObject({ departure: '2026-01-18T14:00', arrival: '2026-01-19T06:00' })
  })

  test('arrival before departure shows an error next to the arrival box', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    change('Scheduled departure', '2026-01-20T10:00')
    change('Scheduled arrival', '2026-01-18T14:00')
    const arrival = screen.getByLabelText('Scheduled arrival')
    expect(arrival).toBeInvalid()
    expect(arrival).toHaveAccessibleDescription(/after departure/i)
  })

  test('changing the mode to air shows the booking agent and boarding pass', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.queryByLabelText(/Booked through/)).toBeNull()
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'air')
    expect(screen.getByLabelText(/Booked through/)).toBeInTheDocument()
    expect(screen.getByLabelText('Boarding pass attached')).toBeInTheDocument()
    expect(latest.journeys[0].travelClass).toBe('economy')
  })

  test('air: asks for the reporting time from the ticket and explains the landing time; cleared when the mode changes', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.queryByLabelText('Reporting time (from the ticket)')).toBeNull()
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'air')
    change('Reporting time (from the ticket)', '2026-02-02T07:00')
    expect(latest.journeys[0].reportingTime).toBe('2026-02-02T07:00')
    expect(screen.getByText(/more than 15 minutes late, enter the actual landing time/)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'train')
    expect(latest.journeys[0].reportingTime).toBeUndefined()
  })

  test('Level 5 and air: asks if the flight was allowed in advance (Level 7 does not)', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'air')
    expect(screen.queryByText(/allowed in advance/i)).toBeNull()
    await setLevel(user, '5')
    expect(screen.getByLabelText(/allowed in advance/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/fare of the entitled/i)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText(/allowed in advance/i), 'yes')
    expect(latest.journeys[0].airPermission).toBe('yes')
    expect(screen.queryByLabelText(/fare of the entitled/i)).toBeNull()
  })

  test('a class above the entitlement asks for the entitled-class fare and mentions the screenshot', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.queryByLabelText(/fare of the entitled/i)).toBeNull()
    await user.selectOptions(screen.getByLabelText('Class travelled'), '1AC')
    expect(screen.getByLabelText(/fare of the entitled/i)).toBeInTheDocument()
    expect(screen.getByText(/screenshot/i)).toBeInTheDocument()
  })

  test('a road journey can be marked local, with its own distance from the office; each journey on its own', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.queryByLabelText(/Local journey/)).toBeNull() // trains cannot be local
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'road')
    expect(screen.queryByLabelText(/Distance from the office/)).toBeNull()
    await user.click(screen.getByLabelText(/Local journey/))
    await user.type(screen.getByLabelText(/Distance from the office/), '18')
    expect(latest.journeys[0]).toMatchObject({ local: true, localKm: 18 })
    // a second journey is separate: not local until its own tick
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.selectOptions(screen.getAllByLabelText('Mode of travel')[1], 'road')
    expect(screen.getAllByLabelText(/Local journey/)[1]).not.toBeChecked()
    expect(latest.journeys[1].local).toBeUndefined()
    // unticking clears the distance; changing to a train clears both
    await user.click(screen.getAllByLabelText(/Local journey/)[0])
    expect(latest.journeys[0].local).toBe(false)
    expect(latest.journeys[0].localKm).toBeUndefined()
    await user.click(screen.getAllByLabelText(/Local journey/)[0])
    await user.selectOptions(screen.getAllByLabelText('Mode of travel')[0], 'train')
    expect(latest.journeys[0].local).toBeUndefined()
  })

  test('a local journey with no distance shows an error beside the box once the bill is asked for', () => {
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.journeys = [{ id: 'j1', from: 'Kochi', to: 'Aluva', mode: 'road', travelClass: 'ownCar', departure: '2026-02-02T09:00', arrival: '2026-02-02T10:00', farePaid: 0, ticketNo: '', local: true }]
    render(<Harness initial={c} showAll />)
    expect(screen.getByRole('alert')).toHaveTextContent('Journey 1: Enter the distance from the office to the duty place in km')
  })

  test('every journey except an own-vehicle one has a Distance (km) box for PFMS; it does not change the bill', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.getByText(/PFMS asks for the distance/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Distance (km)'), '350')
    expect(latest.journeys[0].km).toBe(350)
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'road')
    await user.selectOptions(screen.getByLabelText('Kind of road travel'), 'bus')
    expect(screen.getByLabelText('Distance (km)')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Kind of road travel'), 'deptVehicle')
    expect(screen.getByLabelText('Distance (km)')).toBeInTheDocument()
    // an own vehicle keeps its one box, "Km run", which is also the PFMS distance
    await user.selectOptions(screen.getByLabelText('Kind of road travel'), 'ownCar')
    expect(screen.queryByLabelText('Distance (km)')).toBeNull()
    expect(screen.getByLabelText('Km run')).toBeInTheDocument()
  })

  test('road: a department vehicle needs no km, no rate and no fare, and says nothing is paid', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'road')
    await user.selectOptions(screen.getByLabelText('Kind of road travel'), 'deptVehicle')
    expect(latest.journeys[0].travelClass).toBe('deptVehicle')
    expect(screen.queryByLabelText('Km run')).toBeNull()
    expect(screen.queryByLabelText(/State-notified rate/)).toBeNull()
    expect(screen.queryByLabelText('Between places connected by rail')).toBeNull()
    expect(screen.getByText(/nothing is paid for a journey in a department vehicle/i)).toBeInTheDocument()
  })

  test('Executive class appears only after the premium-train tick', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    const options = () => within(screen.getByLabelText('Class travelled')).getAllByRole('option').map((o) => o.textContent)
    expect(options().join()).not.toMatch(/Executive/)
    await user.click(screen.getByLabelText(/Premium train/))
    expect(options().join()).toMatch(/Executive/)
    expect(latest.journeys[0].trainType).toBe('premium')
    await user.selectOptions(screen.getByLabelText('Class travelled'), 'EC')
    await user.click(screen.getByLabelText(/Premium train/))
    expect(latest.journeys[0].travelClass).not.toBe('EC')
  })

  test('road: kind of travel, km, state rate; a bus between rail-connected places asks for the train fare', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'road')
    expect(screen.getByLabelText('Kind of road travel')).toBeInTheDocument()
    expect(screen.getByLabelText('Km run')).toBeInTheDocument()
    expect(screen.getByLabelText(/State-notified rate per km/)).toBeInTheDocument()
    expect(within(screen.getByLabelText('Kind of road travel')).getByRole('option', { name: 'AC bus' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Kind of road travel'), 'bus')
    expect(screen.queryByLabelText(/fare of the entitled/i)).toBeNull()
    await user.click(screen.getByLabelText('Between places connected by rail'))
    expect(screen.getByLabelText(/fare of the entitled/i)).toBeInTheDocument()
  })
})

describe('hotel, taxi and other items', () => {
  test('a hotel stay has a room charge without GST, a separate GST box and a bill tick', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add hotel stay' }))
    await user.type(screen.getByLabelText('Room charge (without GST) (Rs)'), '2400')
    await user.type(screen.getByLabelText('GST paid (Rs)'), '288')
    await user.click(screen.getByLabelText('Hotel bill attached'))
    await user.type(screen.getByLabelText('Hotel name'), 'Hotel Test')
    await user.type(screen.getByLabelText('City'), 'Bengaluru')
    change('Check-in date', '2026-01-18')
    change('Check-out date', '2026-01-20')
    expect(latest.hotelStays[0]).toMatchObject({ amountPaid: 240000, gstPaid: 28800, billAttached: true, hotelName: 'Hotel Test', city: 'Bengaluru', checkIn: '2026-01-18', checkOut: '2026-01-20' })
  })

  test('local taxi: amount and vehicle number; km only for Levels 12 and 13', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add local taxi day' }))
    change('Taxi date', '2026-01-18')
    await user.type(screen.getByLabelText('Taxi amount (Rs)'), '300')
    await user.type(screen.getByLabelText('Vehicle number'), 'KA01AB1234')
    expect(latest.localTaxi[0]).toMatchObject({ date: '2026-01-18', amount: 30000, vehicleNo: 'KA01AB1234' })
    expect(screen.queryByLabelText('Km run in the city')).toBeNull()
    await setLevel(user, '13')
    expect(screen.getByLabelText('Km run in the city')).toBeInTheDocument()
    await setLevel(user, '14')
    expect(screen.queryByLabelText('Km run in the city')).toBeNull()
  })

  test('other items: advance, leave, training, submission date (no free meals and stay option)', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.queryByLabelText(/Free meals and stay/)).toBeNull()
    await user.type(screen.getByLabelText('Advance taken (Rs)'), '3000')
    await user.click(screen.getByLabelText('Leave was combined with the tour'))
    await user.click(screen.getByLabelText('Officer is on training'))
    change('Date of submitting the claim', '2026-02-12')
    expect(latest.other).toEqual({ advance: 300000, leaveCombined: true, onTraining: true })
    expect(latest.submittedOn).toBe('2026-02-12')
  })

  test('purpose of the journey', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Purpose of the journey'), 'Search at Aluva')
    expect(latest.other.purpose).toBe('Search at Aluva')
    expect(screen.queryByLabelText(/Local journey/)).toBeNull()
  })
})

describe('errors', () => {
  test('an untouched empty form does not shout at the officer', () => {
    render(<Harness />)
    expect(screen.queryAllByRole('alert')).toHaveLength(0)
  })

  test('once the officer asks for the bill, every missing detail is marked, with ONE summary for screen readers', () => {
    render(<Harness showAll />)
    expect(screen.getByLabelText('Name')).toBeInvalid()
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription(/name/i)
    const alerts = screen.getAllByRole('alert')
    expect(alerts).toHaveLength(1)
    expect(alerts[0]).toHaveTextContent(/Please fix/)
    expect(alerts[0]).toHaveTextContent("Officer: Enter the officer's name")
    expect(alerts[0]).toHaveTextContent('Journeys: Add at least one journey')
    expect(screen.getByText('Add at least one journey')).toBeInTheDocument()
  })

  test('the summary says which journey, stay or taxi day each problem is in', async () => {
    const user = userEvent.setup()
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.journeys = [
      { id: 'a', from: 'Kochi', to: 'Delhi', mode: 'train', travelClass: '2AC', trainType: 'regular', departure: '2026-02-02T09:00', arrival: '2026-02-02T13:00', farePaid: 0, ticketNo: '' },
      { id: 'b', from: 'Delhi', to: '', mode: 'train', travelClass: '2AC', trainType: 'regular', departure: '2026-02-03T09:00', arrival: '2026-02-03T13:00', farePaid: 0, ticketNo: '' },
    ]
    render(<Harness initial={c} showAll />)
    expect(screen.getByRole('alert')).toHaveTextContent('Journey 2: Enter where the journey ends')
    await user.click(screen.getByRole('button', { name: 'Add hotel stay' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Hotel stay 1: Enter the hotel name')
  })

  test('required boxes are marked as required for screen readers', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    for (const label of ['Name', 'Designation', 'Headquarters', 'Date of submitting the claim']) {
      expect(screen.getByLabelText(label)).toBeRequired()
    }
    expect(screen.getByLabelText('Employee ID (optional)')).not.toBeRequired()
    expect(screen.getByLabelText('Basic pay (Rs)')).not.toBeRequired()
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    for (const label of ['From', 'To', 'Scheduled departure', 'Scheduled arrival']) expect(screen.getByLabelText(label)).toBeRequired()
    expect(screen.getByLabelText('Ticket or PNR number')).not.toBeRequired()
  })

  test('an amount pasted with commas is taken', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    const fare = screen.getByLabelText('Fare paid (Rs)')
    await user.click(fare)
    await user.paste('1,200')
    expect(latest.journeys[0].farePaid).toBe(120000)
    expect(fare).toHaveValue('1,200')
  })
})

describe('odd dates never blank the form', () => {
  test('a departure before the rates start (a mistyped year) shows an error beside the box, not a blank page', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    await user.selectOptions(screen.getByLabelText('Mode of travel'), 'air')
    change('Scheduled departure', '2016-05-01T10:00')
    change('Scheduled arrival', '2016-05-01T12:00')
    expect(screen.getByLabelText('Scheduled departure')).toHaveAccessibleDescription(/01\.07\.2017/)
    await setLevel(user, '5')
    expect(screen.getByLabelText(/allowed in advance/i)).toBeInTheDocument()
  })

  test('a claim already holding such a date renders', () => {
    const c = emptyClaim('2026-02-10', 'TA-T')
    c.journeys = [{ id: 'j1', from: 'A', to: 'B', mode: 'train', travelClass: '1AC', trainType: 'regular', departure: '1999-01-01T10:00', arrival: '1999-01-01T12:00', farePaid: 0, ticketNo: '' }]
    render(<Harness initial={c} />)
    expect(screen.getByLabelText('Scheduled departure')).toHaveValue('1999-01-01T10:00')
  })
})

describe('formation: Directorate or Commissionerate', () => {
  beforeEach(() => { localStorage.clear(); resetFormationCache() })
  const designationNames = () => within(screen.getByLabelText('Designation')).getAllByRole('option').map((o) => o.textContent)

  test('starts on Directorate; choosing Commissionerate shows its designations, and picking one fills its level', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByLabelText('Formation')).toHaveValue('directorate')
    expect(within(screen.getByLabelText('Formation')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Directorate', 'Commissionerate'])
    await user.selectOptions(screen.getByLabelText('Formation'), 'commissionerate')
    const names = designationNames()
    expect(names.slice(1, 4)).toEqual(['Principal Chief Commissioner', 'Chief Commissioner', 'Principal Commissioner'])
    expect(names).toHaveLength(1 + 16 + 1)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Superintendent')
    expect(latest.officer).toMatchObject({ designation: 'Superintendent', payLevel: 8, basicPay: 4760000 })
  })

  test('the browser remembers the formation for the next form', async () => {
    const user = userEvent.setup()
    const first = render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Formation'), 'commissionerate')
    first.unmount()
    render(<Harness />)
    expect(screen.getByLabelText('Formation')).toHaveValue('commissionerate')
  })

  test('a claim with a Commissionerate designation opens on Commissionerate', () => {
    const c = emptyClaim('2026-02-10', 'TA-T')
    render(<Harness initial={{ ...c, officer: { ...c.officer, designation: 'Inspector', payLevel: 7 } }} />)
    expect(screen.getByLabelText('Formation')).toHaveValue('commissionerate')
    expect(screen.getByLabelText('Designation')).toHaveValue('Inspector')
  })

  test('switching formation clears a designation that is not in the new list, and keeps one that is', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'Tax Assistant')
    await user.selectOptions(screen.getByLabelText('Formation'), 'commissionerate')
    expect(latest.officer.designation).toBe('Tax Assistant')
    await user.selectOptions(screen.getByLabelText('Designation'), 'Inspector')
    await user.selectOptions(screen.getByLabelText('Formation'), 'directorate')
    expect(latest.officer.designation).toBe('')
  })

  test('a typed designation ("Other") is kept when the formation changes', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.selectOptions(screen.getByLabelText('Designation'), 'other')
    await user.type(screen.getByLabelText('Designation (type it)'), 'Ranger')
    await user.selectOptions(screen.getByLabelText('Formation'), 'commissionerate')
    expect(latest.officer.designation).toBe('Ranger')
    expect(screen.getByLabelText('Designation (type it)')).toHaveValue('Ranger')
  })
})
