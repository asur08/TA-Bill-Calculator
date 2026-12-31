import { KindMenu } from '../kinds/KindMenu'
import type { KindRoute } from '../useSection'

/** The LTC tab. */
export function LtcSection({ route, go }: { route: KindRoute; go: (r: KindRoute) => void }) {
  return (
    <>
      <KindMenu label="LTC screens" base="ltc" route={route} go={go} />
      <main>
        <section>
          <h2>LTC claim</h2>
          <p>LTC claims are being built.</p>
        </section>
      </main>
    </>
  )
}
