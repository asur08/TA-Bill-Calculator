/** Work out a medical claim. Pure: the officer's screen and the checker use this same function. */
import { roundToRupee } from '../money'
import { WARD_NAMES, type RateBook } from './cghsTypes'
import cities from '../../data/cghs-cities.json'
import { medChecklist } from './checklist'
import { medWarnings } from './checks'
import { facilityFor } from './hospital'
import { buildLines, startDate, stayOf } from './lines'
import { cityTier, listOn, type CghsCity } from './rateList'
import type { MedLine, MedResult } from './result'
import { MED_ENGINE_VERSION, MED_SETTINGS, type MedSettings } from './settings'
import type { MedClaim } from './types'
import { validateMed } from './validate'
import { entitledWard, rateWard } from './ward'

export const CGHS_CITIES: CghsCity[] = cities

function empty(c: MedClaim, errors: MedResult['errors']): MedResult {
  return { errors, lines: [], warnings: [], checklist: [], stay: null, totalClaimed: 0, totalAllowedExact: 0, totalAllowed: 0, difference: 0, pendingCount: 0, pendingClaimed: 0, advance: c.advance, netPayable: 0, rateListDate: c.rateListDate, engineVersion: MED_ENGINE_VERSION, basis: null }
}

/** The checker's amount for a pending line, when given. */
function decide(l: MedLine, decisions: Record<string, number>): MedLine {
  const d = decisions[l.id]
  if (!l.pending || d === undefined) return l
  return { ...l, allowed: Math.min(d, l.claimed), pending: false, decided: true, reason: `${l.reason}; decided by the checker` }
}

export function calculateMedical(c: MedClaim, book: RateBook, settings: MedSettings = MED_SETTINGS, cityList: CghsCity[] = CGHS_CITIES): MedResult {
  const errors = validateMed(c, book, cityList)
  if (errors.length > 0) return empty(c, errors)
  const list = listOn(book, c.rateListDate)!
  const tier = cityTier(cityList, list, c.city)!
  const on = startDate(c)
  const entitled = entitledWard(c.officer.basicPay, on)
  const ward = c.visit === 'opd' ? { ward: entitled, reason: `${WARD_NAMES[entitled]} ward (entitled)` } : rateWard(entitled, c.wardStayed)
  const fac = facilityFor(c.hospitalType)
  const city = `Tier ${tier} ${c.city}${c.scheme === 'csma' ? ' (nearest CGHS city)' : ''}`
  const lines = buildLines(c, list, { tier, facility: fac.facility, ward: ward.ward, where: `${city}, ${fac.label}, ${ward.reason}` }).map((l) => decide(l, c.decisions))
  const stay = stayOf(c, list)

  const settled = lines.filter((l) => !l.pending)
  const open = lines.filter((l) => l.pending)
  const exact = settled.reduce((a, l) => a + (l.allowed ?? 0), 0)
  const total = settings.rounding === 'rupee' ? roundToRupee(exact) : exact
  const net = total - c.advance
  const round = (p: number) => (settings.rounding === 'rupee' ? (p < 0 ? -roundToRupee(-p) : roundToRupee(p)) : p)
  return {
    errors: [], lines, stay,
    warnings: medWarnings(c, lines, stay, total, settings),
    checklist: medChecklist(c),
    totalClaimed: lines.reduce((a, l) => a + l.claimed, 0),
    totalAllowedExact: exact,
    totalAllowed: total,
    difference: settled.reduce((a, l) => a + l.claimed, 0) - total,
    pendingCount: open.length,
    pendingClaimed: open.reduce((a, l) => a + l.claimed, 0),
    advance: c.advance,
    netPayable: round(net),
    rateListDate: c.rateListDate,
    engineVersion: MED_ENGINE_VERSION,
    basis: { tier, facility: fac.facility, ward: ward.ward, city: c.city },
  }
}
