import { KindMenu } from '../kinds/KindMenu'
import type { KindRoute } from '../useSection'

/** The Medical tab. */
export function MedSection({ route, go }: { route: KindRoute; go: (r: KindRoute) => void }) {
  return (
    <>
      <KindMenu label="Medical screens" base="med" route={route} go={go} />
      <main>
        <section>
          <h2>Medical claim</h2>
          <p>Medical claims are being built. Use the TA bill or LTC tab for now.</p>
        </section>
      </main>
    </>
  )
}
