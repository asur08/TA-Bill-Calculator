import { useEffect, useState } from 'react'
import {
  DEFAULT_SETTINGS, formatDate, formatRupees, getDailyRates, RATES_VERSION, SELF_CERTIFY_MAX_LEVEL, X_CLASS_HOTEL,
  type LocalDate, type Settings,
} from '../../rules'
import { CheckField } from '../fields'
import { todayLocal } from '../claimFactory'

/** One level in each band, with the label the OM uses. */
const BANDS: { level: number; label: string }[] = [
  { level: 14, label: 'Level 14 and above' },
  { level: 12, label: 'Levels 12 and 13' },
  { level: 9, label: 'Levels 9 to 11' },
  { level: 6, label: 'Levels 6 to 8' },
  { level: 1, label: 'Level 5 and below' },
]

const Badge = () => <span className="badge">TO CONFIRM</span>

export function SettingsScreen({ settings, onChange, today }: { settings: Settings; onChange: (s: Settings) => void; today?: LocalDate }) {
  const date = today ?? todayLocal()
  const [cities, setCities] = useState(settings.xClass.cities.join('\n'))
  const [qrText, setQrText] = useState(String(settings.qrMaxVersion))
  // Keep what is being typed, but follow the settings when they change from outside (Reset to defaults).
  useEffect(() => {
    const typed = cities.split('\n').map((c) => c.trim()).filter(Boolean)
    if (typed.join('|') !== settings.xClass.cities.join('|')) setCities(settings.xClass.cities.join('\n'))
  }, [settings.xClass.cities]) // eslint-disable-line react-hooks/exhaustive-deps

  // Same for the QR size: free typing, tidied when the box is left or the settings are reset.
  useEffect(() => {
    const n = Math.round(Number(qrText))
    if (qrText.trim() === '' ? false : Math.min(40, Math.max(1, n)) !== settings.qrMaxVersion) setQrText(String(settings.qrMaxVersion))
  }, [settings.qrMaxVersion]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch })
  const setX = (patch: Partial<Settings['xClass']>) => onChange({ ...settings, xClass: { ...settings.xClass, ...patch } })

  return (
    <section>
      <h2>Settings</h2>
      <p>These settings are kept in this browser. Every bill records the settings it was worked out with, so the checker can see if they differ.</p>

      <fieldset className="card">
        <legend>Rounding</legend>
        <CheckField
          label="Round the final total to the nearest rupee"
          hint="Every line keeps its paise; only the final total is rounded."
          checked={settings.roundTotal}
          onChange={(v) => set({ roundTotal: v })}
        />
      </fieldset>

      <fieldset className="card" aria-label="X-class city hotel limit (to be confirmed)">
        <legend>X-class city hotel limit <Badge /></legend>
        <p className="hint">
          Level {SELF_CERTIFY_MAX_LEVEL} and below, bills only, in X-class cities: {formatRupees(X_CLASS_HOTEL.baseLimit)} a day before any DA-linked rise.
          The order does not say whether the rise applies, or which cities are X-class.
        </p>
        <CheckField label="Apply the X-class hotel limit" checked={settings.xClass.enabled} onChange={(v) => setX({ enabled: v })} />
        <CheckField label="Apply the DA-linked rise to the X-class limit too" checked={settings.xClass.applyMultiplier} onChange={(v) => setX({ applyMultiplier: v })} />
        <div className="field">
          <label htmlFor="x-cities">X-class cities (one per line)</label>
          <textarea
            id="x-cities"
            rows={8}
            value={cities}
            onChange={(e) => {
              setCities(e.target.value)
              setX({ cities: e.target.value.split('\n').map((c) => c.trim()).filter(Boolean) })
            }}
          />
        </div>
      </fieldset>

      <fieldset className="card" aria-label="GST on hotel bills (to be confirmed)">
        <legend>GST on hotel bills <Badge /></legend>
        <p className="hint">A later order is reported to allow GST on top of the hotel ceiling. The original was not available to check.</p>
        <CheckField label="GST allowed on top of the hotel ceiling" checked={settings.hotelGstOnTop} onChange={(v) => set({ hotelGstOnTop: v })} />
      </fieldset>

      <fieldset className="card">
        <legend>QR code size</legend>
        <div className="field">
          <label htmlFor="qr-max">Largest QR code size (version 1 to 40)</label>
          <input
            id="qr-max"
            type="number"
            min={1}
            max={40}
            value={qrText}
            onChange={(e) => {
              setQrText(e.target.value)
              const n = Math.round(Number(e.target.value))
              if (e.target.value.trim() !== '' && Number.isFinite(n)) set({ qrMaxVersion: Math.min(40, Math.max(1, n)) })
            }}
            onBlur={() => setQrText(String(settings.qrMaxVersion))}
          />
          <p className="hint">Claims too big for this size go to a .tabill file instead. A larger size makes a denser code that is harder to scan.</p>
        </div>
      </fieldset>

      <div className="actions">
        <button type="button" onClick={() => onChange(structuredClone(DEFAULT_SETTINGS))}>Reset to defaults</button>
      </div>

      <h3>Rates in force</h3>
      <p>Rates version {RATES_VERSION}, as on {formatDate(date)}. These come from the rates file and cannot be changed here.</p>
      <table className="lines" aria-label="Rates in force">
        <thead>
          <tr>
            <th scope="col">Pay level</th><th scope="col" className="num">Hotel a day</th>
            <th scope="col">Local taxi a day</th><th scope="col" className="num">Food a day (full)</th>
          </tr>
        </thead>
        <tbody>
          {BANDS.map(({ level, label }) => {
            const r = getDailyRates(level, date)
            return (
              <tr key={level}>
                <td data-label="Pay level">{label}</td>
                <td data-label="Hotel a day" className="num">{formatRupees(r.hotel)}</td>
                <td data-label="Local taxi a day">
                  {r.taxi.kind === 'perDay' ? formatRupees(r.taxi.limit) : r.taxi.kind === 'kmCap' ? `AC taxi up to ${r.taxi.km} km a day` : 'AC taxi at actual cost'}
                </td>
                <td data-label="Food a day (full)" className="num">{formatRupees(r.food)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="hint">
        Road mileage where no state rate is notified: own car or taxi {formatRupees(getDailyRates(7, date).mileagePerKm.car)} a km,
        auto or own two-wheeler {formatRupees(getDailyRates(7, date).mileagePerKm.twoWheeler)} a km.
      </p>
    </section>
  )
}
