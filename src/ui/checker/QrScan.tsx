import { useEffect, useRef, useState } from 'react'
import QrScanner from 'qr-scanner'

/** Live camera scanner. Kept thin: the library does the work, and it is checked by hand on a real phone. */
export function QrScan({ onText }: { onText: (text: string) => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const latest = useRef(onText)
  latest.current = onText
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setProblem('Camera needs the page opened over https or on this computer.')
      return
    }
    let gone = false
    const scanner = new QrScanner(video.current!, (r) => latest.current(r.data), {
      returnDetailedScanResult: true,
      highlightScanRegion: true,
      highlightCodeOutline: true,
      preferredCamera: 'environment',
    })
    scanner.start().catch(() => {
      if (!gone) setProblem('Could not open the camera. Allow camera access, or scan from a photo instead.')
    })
    return () => {
      gone = true
      scanner.stop()
      scanner.destroy()
    }
  }, [])

  return (
    <div className="scanner">
      <video ref={video} playsInline muted />
      {problem && <p role="alert" className="error">{problem}</p>}
    </div>
  )
}
