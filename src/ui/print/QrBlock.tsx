import { qrSvgDataUrl } from './qrSvg'

export function QrBlock({ text }: { text: string }) {
  let src: string
  try {
    src = qrSvgDataUrl(text)
  } catch {
    return <p className="qr-missing">The QR code could not be drawn. Submit the .tabill file with this bill.</p>
  }
  return <img className="qr" src={src} alt="Claim QR code" />
}
