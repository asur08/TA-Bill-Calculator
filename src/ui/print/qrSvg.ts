import QRCode from 'qrcode'

/**
 * The QR code as an SVG picture (data URL), drawn from the library's own grid of squares:
 * crisp at any print size, no canvas needed. A 4-square white border is kept around it, as scanners expect.
 * Throws if the text is too big for any QR code; callers check `qrFit` first.
 */
export function qrSvgDataUrl(text: string): string {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const n = modules.size
  let path = ''
  for (let y = 0; y < n; y++) {
    let x = 0
    while (x < n) {
      if (!modules.get(y, x)) { x++; continue }
      const start = x
      while (x < n && modules.get(y, x)) x++
      path += `M${start + 4} ${y + 4}h${x - start}v1h-${x - start}z`
    }
  }
  const size = n + 8
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
    `<rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
