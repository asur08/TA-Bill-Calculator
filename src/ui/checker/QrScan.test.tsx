import { act, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const { instances, startImpl } = vi.hoisted(() => ({
  instances: [] as { cb: (r: { data: string }) => void; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; destroy: ReturnType<typeof vi.fn> }[],
  startImpl: { fail: false },
}))
vi.mock('qr-scanner', () => ({
  default: class {
    cb: (r: { data: string }) => void
    start = vi.fn(async () => { if (startImpl.fail) throw new Error('denied') })
    stop = vi.fn()
    destroy = vi.fn()
    constructor(_video: unknown, cb: (r: { data: string }) => void) { this.cb = cb; instances.push(this as never) }
  },
}))
import { QrScan } from './QrScan'

beforeEach(() => { instances.length = 0; startImpl.fail = false })
afterEach(() => { Reflect.deleteProperty(navigator, 'mediaDevices') })

describe('QrScan (the camera part is thin; the library itself is checked by hand)', () => {
  test('without camera support it says what is needed instead of failing', () => {
    render(<QrScan onText={() => {}} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Camera needs the page opened over https or on this computer')
    expect(instances).toHaveLength(0)
  })

  test('with a camera it starts scanning and passes on what it reads', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } })
    const onText = vi.fn()
    render(<QrScan onText={onText} />)
    await waitFor(() => expect(instances).toHaveLength(1))
    expect(instances[0].start).toHaveBeenCalled()
    act(() => instances[0].cb({ data: 'TAB1:abc' }))
    expect(onText).toHaveBeenCalledWith('TAB1:abc')
  })

  test('leaving the screen switches the camera off', async () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } })
    const { unmount } = render(<QrScan onText={() => {}} />)
    await waitFor(() => expect(instances).toHaveLength(1))
    unmount()
    expect(instances[0].destroy).toHaveBeenCalled()
  })

  test('a refused camera says how to carry on', async () => {
    startImpl.fail = true
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: vi.fn() } })
    render(<QrScan onText={() => {}} />)
    expect(await screen.findByRole('alert')).toHaveTextContent(/Could not open the camera.*photo/i)
  })
})
