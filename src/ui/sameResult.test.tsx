/** Spec test 5: the same claim gives identical results on the officer screen and the checker screen. */
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'

vi.mock('./checker/scanImage', () => ({ scanImageFile: vi.fn() }))
import { CheckerScreen } from './checker/CheckerScreen'
import { ResultScreen } from './result/ResultScreen'
import { encodeBill, snapshotOf } from '../codec/codec'
import { openRegister } from '../register/register'
import { calculateClaim, DEFAULT_SETTINGS, type Claim } from '../rules'
import { level5AirClaim, test1Claim } from '../rules/fixtures'

/** Everything a reader sees in the result: the lines, the totals, the banner and the decisions. */
function readResult(): { lines: string[][]; totals: string; banner: string | null; decisions: string | null } {
  const region = screen.getByRole('region', { name: 'Result' })
  const table = within(region).getByRole('table', { name: 'Bill lines' })
  const lines = within(table).getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell').map((c) => c.textContent ?? ''))
  const totals = region.querySelector('dl.totals')!.textContent ?? ''
  const banner = within(region).queryByRole('status')?.textContent ?? null
  const decisions = within(region).queryByRole('region', { name: 'Decisions needed' })?.textContent ?? null
  return { lines, totals, banner, decisions }
}

function officerView(c: Claim) {
  const { unmount } = render(<ResultScreen claim={c} settings={DEFAULT_SETTINGS} />)
  const seen = readResult()
  unmount()
  return seen
}

function checkerView(c: Claim) {
  const text = encodeBill({ v: 1, claim: c, printed: snapshotOf(calculateClaim(c, DEFAULT_SETTINGS)) })
  const { unmount } = render(<CheckerScreen settings={DEFAULT_SETTINGS} register={openRegister('same-' + Math.random().toString(36).slice(2))} />)
  fireEvent.change(screen.getByLabelText('Open a .tabill file'), { target: { files: [new File([text], 'bill.tabill')] } })
  return { unmount }
}

describe('spec test 5', () => {
  for (const [name, make] of [['test 1 (Level 7, train)', test1Claim], ['test 2 (Level 5 flies)', level5AirClaim]] as const) {
    test(`${name}: identical lines, totals, banner and decisions on both screens`, async () => {
      const officer = officerView(make())
      const { unmount } = checkerView(make())
      await screen.findByText('No differences from the printed bill')
      expect(readResult()).toEqual(officer)
      unmount()
    })
  }

  test('the figures really are there (guards against comparing two empty screens)', () => {
    const o = officerView(test1Claim())
    expect(o.lines).toHaveLength(9)
    expect(o.totals).toContain('Rs 5,119.00')
    const l5 = officerView(level5AirClaim())
    expect(l5.banner).toContain('Provisional')
    expect(l5.decisions).toContain('Rs 6,000.00')
  })
})
