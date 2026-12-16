import { afterEach, expect, test, vi } from 'vitest'
import { downloadText } from './download'
import { readBlob } from './readBlob'

afterEach(() => vi.restoreAllMocks())

test('downloadText saves the text under the file name through a temporary link', async () => {
  let blob: Blob | undefined
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: (b: Blob) => { blob = b; return 'blob:test' } })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
  let clicked: HTMLAnchorElement | undefined
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { clicked = this })
  downloadText('TA-E1001-2026-01-18.tabill', 'TAB1:abc')
  expect(clicked?.download).toBe('TA-E1001-2026-01-18.tabill')
  expect(clicked?.href).toBe('blob:test')
  expect(await readBlob(blob!)).toBe('TAB1:abc')
  expect(document.querySelector('a[download]')).toBeNull()
})
