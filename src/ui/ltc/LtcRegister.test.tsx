import { render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { LtcRegister } from './LtcRegister'
import { openKindStore, type KindStore } from '../../register/kindStore'
import { ltcEntryFrom, type LtcEntry } from '../../register/ltcEntry'
import { calculateLtc } from '../../rules/ltc'
import { ltcHomeTownClaim } from '../../rules/ltc/fixtures'

const handles: KindStore<LtcEntry>[] = []
afterEach(() => { for (const s of handles.splice(0)) s.close() })

test('lists passed LTC bills newest first, and shows the bills to check', async () => {
  const store = openKindStore<LtcEntry>('ltc-reg-' + Math.random().toString(36).slice(2))
  handles.push(store)
  const e = (id: string, at: string) => { const c = ltcHomeTownClaim({ claimId: id }); return ltcEntryFrom(c, calculateLtc(c), at) }
  await store.add(e('L-OLD', '2026-05-21T10:00'))
  await store.add(e('L-NEW', '2026-05-22T10:00'))
  render(<LtcRegister store={store} />)
  const table = await screen.findByRole('table', { name: 'Passed LTC bills' })
  const ids = within(table).getAllByRole('row').slice(1).map((r) => r.querySelectorAll('td')[1].textContent)
  expect(ids).toEqual(['L-NEW', 'L-OLD'])
  expect(within(screen.getByRole('region', { name: 'LTC bills to check' })).getByText(/two home town LTCs in block 2026–2029, first half/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Export to Excel' })).toBeEnabled()
})

test('an empty register says so', async () => {
  const store = openKindStore<LtcEntry>('ltc-reg-' + Math.random().toString(36).slice(2))
  handles.push(store)
  render(<LtcRegister store={store} />)
  expect(await screen.findByText('No LTC bills have been passed in this browser yet.')).toBeInTheDocument()
})
