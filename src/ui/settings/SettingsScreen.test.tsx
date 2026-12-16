import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, test } from 'vitest'
import { SettingsScreen } from './SettingsScreen'
import { DEFAULT_SETTINGS, RATES_VERSION, type Settings } from '../../rules'

let latest: Settings
function Harness({ initial = DEFAULT_SETTINGS }: { initial?: Settings }) {
  const [s, setS] = useState(initial)
  latest = s
  return <SettingsScreen settings={s} onChange={setS} today="2026-01-18" />
}

describe('SettingsScreen', () => {
  test('marks what is still to be confirmed', () => {
    render(<Harness />)
    expect(screen.getAllByText('TO CONFIRM')).toHaveLength(2)
    expect(within(screen.getByRole('group', { name: /X-class city hotel limit/ })).getByText('TO CONFIRM')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: /GST on hotel/ })).getByText('TO CONFIRM')).toBeInTheDocument()
  })

  test('rounding can be switched off and on', async () => {
    render(<Harness />)
    const box = screen.getByLabelText('Round the final total to the nearest rupee')
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(latest.roundTotal).toBe(false)
    await userEvent.click(box)
    expect(latest.roundTotal).toBe(true)
  })

  test('the X-class rule and its 25% rise are two separate switches', async () => {
    render(<Harness />)
    expect(screen.getByLabelText('Apply the X-class hotel limit')).toBeChecked()
    expect(screen.getByLabelText('Apply the DA-linked rise to the X-class limit too')).not.toBeChecked()
    await userEvent.click(screen.getByLabelText('Apply the DA-linked rise to the X-class limit too'))
    expect(latest.xClass.applyMultiplier).toBe(true)
    await userEvent.click(screen.getByLabelText('Apply the X-class hotel limit'))
    expect(latest.xClass.enabled).toBe(false)
  })

  test('the X-class city list is editable, one city per line', async () => {
    render(<Harness />)
    const box = screen.getByLabelText('X-class cities (one per line)')
    expect((box as HTMLTextAreaElement).value.split('\n')).toEqual(DEFAULT_SETTINGS.xClass.cities)
    await userEvent.clear(box)
    await userEvent.type(box, 'Delhi{enter}Mumbai{enter}{enter}  Pune  ')
    expect(latest.xClass.cities).toEqual(['Delhi', 'Mumbai', 'Pune'])
  })

  test('GST on top of the hotel ceiling is a switch', async () => {
    render(<Harness />)
    const box = screen.getByLabelText('GST allowed on top of the hotel ceiling')
    expect(box).toBeChecked()
    await userEvent.click(box)
    expect(latest.hotelGstOnTop).toBe(false)
  })

  test('the largest QR size can be changed, kept between 1 and 40', async () => {
    render(<Harness />)
    const box = screen.getByLabelText('Largest QR code size (version 1 to 40)')
    expect(box).toHaveValue(DEFAULT_SETTINGS.qrMaxVersion)
    await userEvent.clear(box)
    await userEvent.type(box, '35')
    expect(latest.qrMaxVersion).toBe(35)
    await userEvent.clear(box)
    await userEvent.type(box, '99')
    expect(latest.qrMaxVersion).toBe(40)
    await userEvent.clear(box)
    await userEvent.type(box, '0')
    expect(latest.qrMaxVersion).toBe(1)
  })

  test('Reset to defaults puts every setting back', async () => {
    render(<Harness initial={{ ...DEFAULT_SETTINGS, roundTotal: false, hotelGstOnTop: false, qrMaxVersion: 12, xClass: { enabled: false, applyMultiplier: true, cities: ['Delhi'] } }} />)
    await userEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }))
    expect(latest).toEqual(DEFAULT_SETTINGS)
    expect((screen.getByLabelText('X-class cities (one per line)') as HTMLTextAreaElement).value.split('\n')).toEqual(DEFAULT_SETTINGS.xClass.cities)
  })

  test('shows the rates version and what the app pays today, from the rates file', () => {
    render(<Harness />)
    expect(screen.getByText(new RegExp(RATES_VERSION))).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'Rates in force' })
    const rows = within(table).getAllByRole('row')
    expect(rows).toHaveLength(1 + 5)
    const l68 = rows.find((r) => /6 to 8/.test(r.textContent ?? ''))!
    expect(l68).toHaveTextContent('Rs 937.50')
    expect(l68).toHaveTextContent('Rs 281.25')
    expect(l68).toHaveTextContent('Rs 1,000.00')
    expect(rows.find((r) => /12 and 13/.test(r.textContent ?? ''))).toHaveTextContent(/up to 50 km/i)
    expect(rows.find((r) => /14 and above/.test(r.textContent ?? ''))).toHaveTextContent(/actual cost/i)
  })

  test('the rates are shown, not editable: they live in the rates file', () => {
    render(<Harness />)
    const table = screen.getByRole('table', { name: 'Rates in force' })
    expect(within(table).queryAllByRole('textbox')).toHaveLength(0)
  })
})
