import QrScanner from 'qr-scanner'

/** Reads the QR code in a picture. Rejects when there is none. (The only place the picture scanner is used, so tests can stand in for it.) */
export async function scanImageFile(file: File): Promise<string> {
  const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true })
  return result.data
}
