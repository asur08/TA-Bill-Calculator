import { X_CLASS_HOTEL } from './rates'

export interface Settings {
  /** Round the final total to the nearest rupee (lines always keep paise). */
  roundTotal: boolean
  /** TO CONFIRM: OM para 2 E(ii) Class X hotel ceiling. */
  xClass: { enabled: boolean; applyMultiplier: boolean; cities: string[] }
  /** Largest QR version (1-40) allowed before the claim goes to a .tabill file. */
  qrMaxVersion: number
  /** TO CONFIRM: GST on a hotel bill allowed on top of the ceiling. */
  hotelGstOnTop: boolean
  /** Print the bill's own QR code (with the claim, and the team ID of a team trip). Off: the .tabill file goes instead. */
  printQr: boolean
}

export const DEFAULT_SETTINGS: Settings = {
  roundTotal: true,
  xClass: {
    enabled: true,
    applyMultiplier: X_CLASS_HOTEL.defaultApplyMultiplier,
    cities: [...X_CLASS_HOTEL.defaultCities],
  },
  qrMaxVersion: 30,
  hotelGstOnTop: true,
  printQr: false,
}

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase()

export function isXClassCity(city: string, s: Settings): boolean {
  const c = norm(city)
  return c !== '' && s.xClass.cities.some((x) => norm(x) === c)
}
