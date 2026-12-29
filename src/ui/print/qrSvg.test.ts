import QRCode from 'qrcode'
import { describe, expect, test } from 'vitest'
import { qrSvgDataUrl } from './qrSvg'

/** Read the squares back out of the SVG so we can compare with the QR library's own grid. */
function matrixFromSvg(url: string): { size: number; dark: Set<string> } {
  const svg = decodeURIComponent(url.slice(url.indexOf(',') + 1))
  const size = Number(/viewBox="0 0 (\d+) \d+"/.exec(svg)![1]) - 8
  const dark = new Set<string>()
  for (const m of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(m[3]); i++) dark.add(`${Number(m[1]) - 4 + i},${Number(m[2]) - 4}`)
  }
  return { size, dark }
}

describe('qrSvgDataUrl', () => {
  test('is an SVG data URL with a 4-square quiet zone around the code', () => {
    const url = qrSvgDataUrl('TAB1:hello')
    expect(url.startsWith('data:image/svg+xml')).toBe(true)
    const svg = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    expect(svg).toContain('<svg')
    expect(svg).toContain('fill="#fff"')
    expect(svg).toContain('shape-rendering="crispEdges"')
  })

  test('draws exactly the squares the QR library says are dark', () => {
    for (const text of ['TAB1:hello', 'TAB1:' + 'abc+/='.repeat(60)]) {
      const lib = QRCode.create(text, { errorCorrectionLevel: 'M' })
      const { size, dark } = matrixFromSvg(qrSvgDataUrl(text))
      expect(size).toBe(lib.modules.size)
      const expected = new Set<string>()
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (lib.modules.get(y, x)) expected.add(`${x},${y}`)
      expect(dark).toEqual(expected)
    }
  })

  test('a text too big for any QR code throws (the caller checks qrFit first)', () => {
    expect(() => qrSvgDataUrl('x'.repeat(6000))).toThrow()
  })
})
