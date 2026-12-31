import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { LtcResultScreen } from './LtcResult'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'
import * as download from '../download'

afterEach(() => vi.restoreAllMocks())

describe('the LTC result screen', () => {
  test('shows the lines and total, and downloads an .ltcbill file', async () => {
    const user = userEvent.setup()
    const spy = vi.spyOn(download, 'downloadText').mockImplementation(() => {})
    render(<LtcResultScreen claim={ltcHomeTownClaim()} />)
    expect(screen.getAllByText('Leave encashment, 10 days').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Rs 36,567.00').length).toBeGreaterThan(0)
    await user.click(screen.getByRole('button', { name: 'Download .ltcbill' }))
    const [name, text] = spy.mock.calls[0]
    expect(name).toBe('LTC-E2001-2026-05-02.ltcbill')
    expect(text.startsWith('LTC1:')).toBe(true)
  })

  test('prints with its own title', async () => {
    const user = userEvent.setup()
    let title = ''
    vi.spyOn(window, 'print').mockImplementation(() => { title = document.title })
    render(<LtcResultScreen claim={ltcHomeTownClaim()} />)
    await user.click(screen.getByRole('button', { name: 'Print or save as PDF' }))
    expect(title).toBe('LTC Bill - R. Pillai - 02.05.2026')
  })

  test('the printable has the form, the certificates and no picture', () => {
    const { container } = render(<LtcResultScreen claim={ltcHomeTownClaim()} />)
    const p = container.querySelector('.ltc-print')!
    expect(p.textContent).toContain('CLAIM FOR LEAVE TRAVEL CONCESSION')
    expect(p.textContent).toContain('Certified that the journey was performed')
    expect(p.querySelector('img, svg')).toBeNull()
  })

  test('a provisional bill says so', () => {
    const c = ltcHomeTownClaim({ earlier: { homeTown: 0, allIndia: 0, homeTownThisHalf: true, encashedDays: 0 } })
    render(<LtcResultScreen claim={c} />)
    expect(screen.getByRole('status')).toHaveTextContent('Provisional — 1 decision pending')
  })
})
