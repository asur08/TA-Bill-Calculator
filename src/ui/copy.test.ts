import { afterEach, expect, test, vi } from 'vitest'
import { copyText } from './copy'

afterEach(() => { vi.restoreAllMocks(); Reflect.deleteProperty(navigator, 'clipboard') })

test('uses the clipboard when the browser has one', async () => {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
  expect(await copyText('281.25')).toBe(true)
  expect(writeText).toHaveBeenCalledWith('281.25')
})

test('falls back to the old copy command when there is no clipboard', async () => {
  const exec = vi.fn().mockReturnValue(true)
  Object.defineProperty(document, 'execCommand', { configurable: true, value: exec })
  expect(await copyText('Kochi')).toBe(true)
  expect(exec).toHaveBeenCalledWith('copy')
  expect(document.querySelector('textarea')).toBeNull() // the helper box is cleaned up
})

test('says so when nothing worked', async () => {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) } })
  Object.defineProperty(document, 'execCommand', { configurable: true, value: vi.fn().mockReturnValue(false) })
  expect(await copyText('x')).toBe(false)
})
