import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import App from './App'
import { encodeBill, snapshotOf } from '../codec/codec'
import { calculateClaim, DEFAULT_SETTINGS } from '../rules'
import { test1Claim } from '../rules/fixtures'

const billText = () => encodeBill({ v: 1, claim: test1Claim(), printed: snapshotOf(calculateClaim(test1Claim(), DEFAULT_SETTINGS)) })

describe('navigation', () => {
  test('opens on the officer form', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1, name: 'TA Bill Calculator' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Officer form' })).toBeInTheDocument()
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

  test('a damaged draft is ignored and the form starts empty', () => {
    localStorage.setItem('ta.draft', '{"officer":5}')
    render(<App />)
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  test('start a new claim clears the form after a confirmation', async () => {
    const user = userEvent.setup()
    localStorage.setItem('ta.draft', JSON.stringify(test1Claim()))
    render(<App />)
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await user.click(screen.getByRole('button', { name: 'Start new claim' }))
    expect(screen.getByLabelText('Name')).toHaveValue('Test Officer')
    confirm.mockReturnValue(true)
    await user.click(screen.getByRole('button', { name: 'Start new claim' }))
    expect(screen.getByLabelText('Name')).toHaveValue('')
    expect(JSON.parse(localStorage.getItem('ta.draft')!).journeys).toEqual([])
    confirm.mockRestore()
  })
})

describe('open a saved .tabill file', () => {
  const upload = (text: string) => {
    const file = new File([text], 'bill.tabill', { type: 'text/plain' })
    fireEvent.change(screen.getByLabelText('Open a .tabill file to edit'), { target: { files: [file] } })
  }

  test('loads the claim into the form', async () => {
    render(<App />)
    upload(billText())
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Test Officer'))
    expect(screen.getAllByLabelText('From')).toHaveLength(2)
  })

  test('a file that is not a bill says so in plain words', async () => {
    render(<App />)
    upload('hello')
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a TA bill/i)
    expect(screen.getByLabelText('Name')).toHaveValue('')
  })

  test('a damaged file and a file from a newer version each get their own message', async () => {
    render(<App />)
    upload('TAB1:@@@@')
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not read/i)
    upload('TAB2:abc')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/newer version/i))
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
