import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import App from './App'
import { V1_CLAIM } from '../codec/v1fixtures'
import { encodeBill, snapshotOf } from '../codec/codec'
import { calculateClaim, DEFAULT_SETTINGS, teamTripOf } from '../rules'
import { leaderClaim, test1Claim } from '../rules/fixtures'
import { teamShare } from '../codec/teamLink'

const billText = () => encodeBill({ v: 1, claim: test1Claim(), printed: snapshotOf(calculateClaim(test1Claim(), DEFAULT_SETTINGS)) })

describe('navigation', () => {
  test('opens on the officer form', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'TA Bill Calculator' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Officer form' })).toBeInTheDocument()
  })

  test('the menu has a PFMS sheet screen between the form and the checker', async () => {
    const user = userEvent.setup()
    render(<App />)
    const names = within(screen.getByRole('navigation', { name: 'Screens' })).getAllByRole('link').map((a) => a.textContent)
    expect(names).toEqual(['Officer form', 'PFMS sheet', 'Checker', 'Register', 'Settings'])
    await user.click(screen.getByRole('link', { name: 'PFMS sheet' }))
    expect(window.location.hash).toBe('#/pfms')
    expect(screen.getByRole('heading', { level: 2, name: 'PFMS entry sheet' })).toBeInTheDocument()
  })

  test('the menu moves between the four screens', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('link', { name: 'Checker' }))
    expect(window.location.hash).toBe('#/checker')
    expect(screen.getByRole('heading', { level: 2, name: 'Checker' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Register' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Register' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Officer form' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Officer form' })).toBeInTheDocument()
  })

  test('a link straight to #/settings opens settings, and an unknown address opens the officer form', () => {
    window.location.hash = '#/settings'
    const first = render(<App />)
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument()
    first.unmount()
    window.location.hash = '#/nonsense'
    render(<App />)
    expect(screen.getByRole('heading', { level: 2, name: 'Officer form' })).toBeInTheDocument()
  })
})

describe('draft', () => {
  test('typing is saved in this browser and comes back after a reload', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await user.type(screen.getByLabelText('Name'), 'A. Nair')
    expect(JSON.parse(localStorage.getItem('ta.draft')!).officer.name).toBe('A. Nair')
    first.unmount()
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('A. Nair')
  })

  test('a saved draft fills the whole form, journeys included', () => {
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('Test Officer')
    expect(screen.getAllByLabelText('From')).toHaveLength(2)
    expect(screen.getByLabelText('Hotel name')).toHaveValue('Hotel Test')
  })

  test('a draft saved by the old claim format (version 1) still opens', () => {
    localStorage.setItem('ta.draft', JSON.stringify(V1_CLAIM))
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('Test Officer')
    expect(JSON.parse(localStorage.getItem('ta.draft')!).schemaVersion).toBe(1) // upgraded in memory; saved again on the next change
  })

  test('a damaged draft is ignored and the form starts empty', () => {
    localStorage.setItem('ta.draft', '{"officer":5}')
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  test('start a new claim erases everything in the form, the officer\'s details too, and gives a new claim ID', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: 'Start new claim' }))
    expect(screen.getAllByLabelText('From')).toHaveLength(2)
    expect(screen.getByLabelText('Name')).toHaveValue('Test Officer')
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/everything in the form will be cleared/i))
    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Start new claim' }))
    expect(screen.queryAllByLabelText('From')).toHaveLength(0)
    expect(screen.queryAllByLabelText('Hotel name')).toHaveLength(0)
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(screen.getByLabelText('Designation')).toHaveValue('')
    expect(screen.getByLabelText('Employee ID (optional)')).toHaveValue('')
    expect(screen.getByLabelText('Headquarters')).toHaveValue('')
    const saved = JSON.parse(localStorage.getItem('ta.draft')!)
    expect(saved.journeys).toEqual([])
    expect(saved.officer).toEqual({ name: '', designation: '', employeeId: '', payLevel: 7, basicPay: 0, headquarters: '' })
    expect(saved.claimId).not.toBe('TA-TEST-0001')
    confirm.mockRestore()
  })

  test('a designation typed under "Other", money and km boxes are all empty after a new claim', async () => {
    const user = userEvent.setup()
    const c = test1Claim()
    c.officer.designation = 'Superintendent'
    c.other = { ...c.other, advance: 300000, purpose: 'Audit' }
    c.journeys[0] = { ...c.journeys[0], mode: 'road', travelClass: 'ownCar', km: 120, farePaid: 150000 }
    localStorage.setItem('ta.draft', JSON.stringify(c))
    render(<App />)
    expect(screen.getByLabelText('Designation (type it)')).toHaveValue('Superintendent')
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Start new claim' }))
    expect(screen.queryByLabelText('Designation (type it)')).toBeNull()
    expect(screen.getByLabelText('Advance taken (Rs)')).toHaveValue('')
    expect(screen.getByLabelText('Purpose of the journey')).toHaveValue('')
    // a journey added afterwards starts blank: no km or fare left over from the old claim
    await user.click(screen.getByRole('button', { name: 'Add journey' }))
    expect(screen.getByLabelText('Fare paid (Rs)')).toHaveValue('')
    expect(screen.getByLabelText('Scheduled departure')).toHaveValue('')
    vi.restoreAllMocks()
  })
})

describe('a draft that cannot be used never locks the officer out', () => {
  test('a draft with an impossible pay level is ignored', () => {
    localStorage.setItem('ta.draft', JSON.stringify({ ...test1Claim(), officer: { ...test1Claim().officer, payLevel: 19 } }))
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  test('a draft with a journey before the rates start still opens', () => {
    const c = test1Claim()
    c.journeys[0] = { ...c.journeys[0], departure: '2016-05-01T10:00', arrival: '2016-05-01T20:00' }
    localStorage.setItem('ta.draft', JSON.stringify(c))
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('Test Officer')
  })
})

describe('the officer form has no file to open', () => {
  test('there is no "Open a .tabill file to edit" button; the checker keeps its own', () => {
    render(<App />)
    expect(screen.queryByLabelText('Open a .tabill file to edit')).toBeNull()
    expect(screen.getByLabelText('Open a .tabill file')).toBeInTheDocument() // the checker's, kept
    expect(screen.getByRole('button', { name: 'Start new claim' })).toBeInTheDocument()
  })
})

describe('working out the bill', () => {
  test('with details missing it marks them and stays on the form', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the bill' }))
    expect(window.location.hash).not.toBe('#/result')
    expect(screen.getByLabelText('Name')).toBeInvalid()
  })

  test('with a complete claim it goes to the result screen', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the bill' }))
    expect(window.location.hash).toBe('#/result')
  })
})

describe('result screen', () => {
  test('a complete claim shows its worked-out bill', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the bill' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Result' })).toBeInTheDocument()
    expect(screen.getAllByText('Rs 5,119.00').length).toBeGreaterThan(0)
  })

  test('opening #/result with an unfinished claim explains and links back to the form', () => {
    window.location.hash = '#/result'
    render(<App />)
    expect(screen.getByRole('alert')).toHaveTextContent(/cannot be worked out/i)
    expect(screen.getByRole('link', { name: 'Back to the form' })).toHaveAttribute('href', '#/officer')
  })

  test('the result uses the saved settings: rounding off shows no rounded total', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    localStorage.setItem('ta.settings', JSON.stringify({ ...DEFAULT_SETTINGS, roundTotal: false }))
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Work out the bill' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Result' })).toBeInTheDocument()
    expect(screen.queryByText('Rs 5,119.00')).toBeNull()
  })
})

describe('settings reach the bill', () => {
  test('turning rounding off in Settings changes the officer total to Rs 5,118.75', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    await user.click(screen.getByLabelText('Round the final total to the nearest rupee'))
    expect(JSON.parse(localStorage.getItem('ta.settings')!).roundTotal).toBe(false)
    await user.click(screen.getByRole('link', { name: 'Officer form' }))
    await user.click(screen.getByRole('button', { name: 'Work out the bill' }))
    expect(await screen.findByRole('heading', { level: 2, name: 'Result' })).toBeInTheDocument()
    expect(screen.getAllByText('Rs 5,118.75').length).toBeGreaterThan(0)
    expect(screen.queryByText('Rs 5,119.00')).toBeNull()
  })
})


describe('the checker keeps its bill while another screen is open', () => {
  test('a bill loaded in the checker is still there after a look at Settings', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('link', { name: 'Checker' }))
    fireEvent.change(screen.getByLabelText('Open a .tabill file'), { target: { files: [new File([billText()], 'bill.tabill')] } })
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Settings' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2, name: 'Checker' })).toBeNull()
    await user.click(screen.getByRole('link', { name: 'Checker' }))
    expect(screen.getByRole('heading', { level: 2, name: 'Checker' })).toBeInTheDocument()
    expect(screen.getByText('No differences from the printed bill')).toBeInTheDocument()
  })
})

describe('opening a team link', () => {
  const link = () => {
    const s = teamShare(teamTripOf(leaderClaim()), 'http://localhost/#/officer')
    return s.slice(s.indexOf('#'))
  }
  const draft = () => JSON.parse(localStorage.getItem('ta.draft')!)

  test('asks which officer you are, fills the shared part, and puts #/officer back in the address', async () => {
    const user = userEvent.setup()
    window.location.hash = link()
    render(<App />)
    expect(screen.getByText(/You are joining team trip T-ABCD-EFGH \(3 officers\)/)).toBeInTheDocument()
    expect(window.location.hash).toBe('#/officer')
    await user.selectOptions(screen.getByLabelText('Which officer are you?'), '2')
    await user.click(screen.getByRole('button', { name: 'Join team trip' }))
    const c = draft()
    expect(c.team).toMatchObject({ id: 'T-ABCD-EFGH', seat: 2, size: 3 })
    expect(c.journeys.map((j: { from: string }) => j.from)).toEqual(['Kochi', 'Delhi'])
    expect(c.hotelStays.map((h: { id: string }) => h.id)).toEqual(['h1'])
    expect(c.officer.name).toBe('')
  })

  test('with a claim already in the form: asks before replacing it, and keeps your officer details', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    window.location.hash = link()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Join team trip' }))
    expect(confirm.mock.calls[0][0]).toMatch(/Replace your current claim/)
    expect(draft().claimId).toBe(test1Claim().claimId)
    await user.click(screen.getByRole('button', { name: 'Join team trip' }))
    expect(draft().team.seat).toBe(1)
    expect(draft().officer).toEqual(test1Claim().officer)
    expect(draft().claimId).not.toBe(test1Claim().claimId)
    confirm.mockRestore()
  })

  test('cancel leaves the claim as it was', async () => {
    const user = userEvent.setup()
    window.location.hash = link()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Not now' }))
    expect(screen.queryByText(/You are joining team trip/)).toBeNull()
    expect(localStorage.getItem('ta.draft')).toBeNull()
  })

  test('a damaged link says so and changes nothing', () => {
    window.location.hash = '#/join/garbage%%'
    render(<App />)
    expect(screen.getByRole('alert')).toHaveTextContent('This team link is damaged or incomplete')
    expect(window.location.hash).toBe('#/officer')
  })

  test('a link opened while the app is already open is picked up too', async () => {
    render(<App />)
    window.location.hash = link()
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(await screen.findByText(/You are joining team trip T-ABCD-EFGH/)).toBeInTheDocument()
  })
})

describe('claim type tabs', () => {
  const tabs = () => screen.getByRole('navigation', { name: 'Claim type' })

  test('shows three claim type tabs, TA bill first and active', () => {
    window.location.hash = '#/officer'
    render(<App />)
    expect(within(tabs()).getAllByRole('link').map((a) => a.textContent)).toEqual(['TA bill', 'LTC', 'Medical'])
    expect(within(tabs()).getByRole('link', { name: 'TA bill' })).toHaveAttribute('aria-current', 'page')
  })

  test('#/ltc opens the LTC tab, and the TA bill tab goes back to the TA form', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/ltc'
    render(<App />)
    expect(within(tabs()).getByRole('link', { name: 'LTC' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('navigation', { name: 'LTC screens' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Screens' })).toBeNull()
    await user.click(within(tabs()).getByRole('link', { name: 'TA bill' }))
    expect(window.location.hash).toBe('#/officer')
    expect(screen.getByRole('heading', { level: 2, name: 'Officer form' })).toBeInTheDocument()
  })

  test('#/med/register opens the Medical tab', () => {
    window.location.hash = '#/med/register'
    render(<App />)
    expect(within(tabs()).getByRole('link', { name: 'Medical' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('navigation', { name: 'Medical screens' })).toBeInTheDocument()
  })

  test('a TA bill loaded in the TA checker is still there after a visit to the LTC tab', async () => {
    const user = userEvent.setup()
    window.location.hash = '#/checker'
    render(<App />)
    fireEvent.change(screen.getByLabelText('Open a .tabill file'), { target: { files: [new File([billText()], 'bill.tabill')] } })
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    await user.click(within(tabs()).getByRole('link', { name: 'LTC' }))
    expect(window.location.hash).toBe('#/ltc')
    await user.click(within(tabs()).getByRole('link', { name: 'TA bill' }))
    await user.click(screen.getByRole('link', { name: 'Checker' }))
    expect(screen.getByText('No differences from the printed bill')).toBeInTheDocument()
  })

  test('a team link opened from another tab still lands on the TA tab', async () => {
    window.location.hash = '#/ltc'
    render(<App />)
    const s = teamShare(teamTripOf(leaderClaim()), 'http://localhost/#/officer')
    window.location.hash = s.slice(s.indexOf('#'))
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    expect(await screen.findByText(/You are joining team trip T-ABCD-EFGH/)).toBeInTheDocument()
    expect(within(tabs()).getByRole('link', { name: 'TA bill' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('the LTC tab keeps its checker bill while the TA tab is open', () => {
  test('a bill opened in the LTC checker is still there after a visit to the TA tab', async () => {
    const user = userEvent.setup()
    const { ltcCodec } = await import('../codec/ltcCodec')
    const { printedOf } = await import('../codec/kindCodec')
    const { calculateLtc } = await import('../rules/ltc')
    const { ltcHomeTownClaim } = await import('../rules/ltc/fixtures')
    const c = ltcHomeTownClaim()
    window.location.hash = '#/ltc/checker'
    render(<App />)
    fireEvent.change(screen.getByLabelText('Open an .ltcbill file'), { target: { files: [new File([ltcCodec.encode({ v: 1, claim: c, printed: printedOf(calculateLtc(c)) })], 'b.ltcbill')] } })
    expect(await screen.findByText('No differences from the printed bill')).toBeInTheDocument()
    const tabs = screen.getByRole('navigation', { name: 'Claim type' })
    await user.click(within(tabs).getByRole('link', { name: 'TA bill' }))
    await user.click(within(tabs).getByRole('link', { name: 'LTC' }))
    await user.click(within(screen.getByRole('navigation', { name: 'LTC screens' })).getByRole('link', { name: 'Checker' }))
    expect(screen.getByText('No differences from the printed bill')).toBeInTheDocument()
  })
})
