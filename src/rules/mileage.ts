/** Road fares: mileage where no state rate is notified (OM para 2 D) and buses (para 2 A(iii)). */
import { dateOf } from './datetime'
import { formatRupees } from './money'
import { getDailyRates, LOCAL_JOURNEY } from './rates'
import type { Journey, Paise, RuleId, Warning } from './types'

export interface RoadFare { allowed: Paise; reason: string; ruleId: RuleId; warnings: Warning[] }

/** Level 5 and below are entitled to AC-III / Chair car, not AC-II: an AC bus is not theirs where there is no rail (A(iii)(a)). */
const AC_BUS_MIN_LEVEL = 6

/** `local`: the claim is a local journey with the duty place this many km from the office (SR 46 note 11, SR 71). */
export function roadFare(j: Journey, level: number, local?: { km: number; within8km: boolean } | null): RoadFare {
  const kind = j.travelClass
  const warnings: Warning[] = []

  // A department vehicle costs the officer nothing: no fare and no mileage, whatever was entered.
  if (kind === 'deptVehicle') {
    return { allowed: 0, ruleId: 'DEPT_VEHICLE', warnings, reason: 'Journey in a department vehicle: nothing was paid by the officer, so no TA for the journey' }
  }

  if (kind === 'bus' || kind === 'acBus') {
    if (j.railConnected) {
      if (!j.entitledClassFare || j.entitledClassFare <= 0) {
        warnings.push({
          code: 'ROAD_RAIL_CAP', severity: 'warning',
          message: `${j.from} to ${j.to}: enter the train fare of the entitled class, because places connected by rail are capped at it`,
        })
        return {
          allowed: 0, ruleId: 'ROAD_RAIL_CAP', warnings,
          reason: 'Between places connected by rail the fare is capped at the entitled-class train fare, which is not entered, so nothing is allowed yet',
        }
      }
      const allowed = Math.min(j.farePaid, j.entitledClassFare)
      return {
        allowed, ruleId: 'ROAD_RAIL_CAP', warnings,
        reason: `Places connected by rail: paid ${formatRupees(j.farePaid)}; entitled-class train fare ${formatRupees(j.entitledClassFare)} → ${formatRupees(allowed)}`,
      }
    }
    if (kind === 'acBus' && level < AC_BUS_MIN_LEVEL) {
      warnings.push({
        code: 'BUS_CLASS', severity: 'decision',
        message: `${j.from} to ${j.to}: AC bus is for Level ${AC_BUS_MIN_LEVEL} and above where there is no rail; deluxe or ordinary bus for others. For the checker to decide`,
      })
    }
    return {
      allowed: j.farePaid, ruleId: 'BUS_CLASS', warnings,
      reason: `Place not connected by rail: bus fare paid ${formatRupees(j.farePaid)} allowed`,
    }
  }

  // Local journey, duty place within 8 km: no mileage; a hired taxi or auto (public conveyance) is paid the fare.
  if (local?.within8km) {
    const hired = kind === 'taxi' || kind === 'auto'
    return {
      allowed: hired ? j.farePaid : 0, ruleId: 'LOCAL_WITHIN_8KM', warnings,
      reason: hired
        ? `Duty place ${local.km} km from the office, not beyond ${LOCAL_JOURNEY.minKm} km: no mileage; fare paid ${formatRupees(j.farePaid)} for the hired vehicle allowed`
        : `Duty place ${local.km} km from the office, not beyond ${LOCAL_JOURNEY.minKm} km: no mileage for an own vehicle`,
    }
  }

  // Own car, taxi, auto, own two-wheeler: kilometres × rate. The fare paid is not used.
  if (!j.km || j.km <= 0) {
    return { allowed: 0, ruleId: 'ROAD_MILEAGE', warnings, reason: 'Road mileage needs the km run; km not entered, so nothing is allowed yet' }
  }
  const rates = getDailyRates(level, dateOf(j.departure)).mileagePerKm
  const defaultRate = kind === 'ownCar' || kind === 'taxi' ? rates.car : rates.twoWheeler
  const rate = j.notifiedRatePerKm ?? defaultRate
  // Local journey: km up to the distance between the office and the duty place, whichever is less.
  const km = local ? Math.min(j.km, local.km) : j.km
  const allowed = Math.round(km * rate)
  const source = j.notifiedRatePerKm !== undefined ? 'state-notified rate' : 'no state rate notified'
  const capped = local && km < j.km ? `; local journey: ${j.km} km run, paid up to the ${local.km} km between the office and the duty place` : ''
  return {
    allowed, ruleId: 'ROAD_MILEAGE', warnings,
    reason: `${km} km × ${formatRupees(rate)} a km = ${formatRupees(allowed)} (${source})${capped}`,
  }
}
