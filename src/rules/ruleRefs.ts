/** Every rule the engine can apply, with its source, so each reason on screen can name it. */
export type RuleId =
  | 'FOOD_SLAB' | 'HOTEL_LIMIT' | 'HOTEL_BILL_L9' | 'HOTEL_XCITY'
  | 'TAXI_LIMIT' | 'TAXI_50KM' | 'TAXI_ACTUAL' | 'ROAD_MILEAGE'
  | 'FARE_ENTITLED' | 'FARE_HIGHER_CLASS' | 'FARE_L5_AIR' | 'AIR_AGENT' | 'DA_MULTIPLIER'
  | 'LATE_CLAIM' | 'ADVANCE_15D' | 'BOARDING_PASS' | 'OVERLAP' | 'LEAVE_COMBINED' | 'TRAINING'
  | 'ROUTE_HQ' | 'OUTSIDE_TOUR' | 'ROAD_RAIL_CAP' | 'BUS_CLASS' | 'HOTEL_GST' | 'IMPLAUSIBLE_DATES' | 'CLAIM_DATE'
  | 'AIR_REPORTING' | 'LOCAL_JOURNEY' | 'LOCAL_WITHIN_8KM' | 'DEPT_VEHICLE' | 'HQ_SPELLING'
  | 'HOTEL_SHARE' | 'HOTEL_ADULTS' | 'GROUP_TICKET' | 'TEAM_DIFF'

export interface RuleRef { title: string; source: string; para: string }

const OM = 'DoE OM 19030/1/2017-E.IV dt 13.07.2017'
const OM_GST = 'DoE OM 19030/2/2017-E.IV dt 29.06.2018 — TO CONFIRM, original not read'
const BRIEF = 'office brief — not in this OM'
const APP = 'app check'
const SR71 = 'SR 71 (FR-SR Part II, TA rules) — note numbers TO CONFIRM against the office copy'
const LOCAL = 'SR 71 note 3 and DoE letter No. 904302/2018-E.IV dt 12.09.2018'

export const RULES: Record<RuleId, RuleRef> = {
  FOOD_SLAB: { title: 'Food slab', source: OM, para: 'para 2 E(iv), E(v)' },
  HOTEL_LIMIT: { title: 'Hotel limit', source: OM, para: 'para 2 E(i), E(ii)' },
  HOTEL_BILL_L9: { title: 'Hotel bill needed (Level 9 and above)', source: OM, para: 'para 2 E(ii)' },
  HOTEL_XCITY: { title: 'Hotel limit in an X-class city', source: OM, para: 'para 2 E(ii) — TO CONFIRM' },
  HOTEL_GST: { title: 'GST on hotel', source: OM_GST, para: '' },
  TAXI_LIMIT: { title: 'Local taxi limit', source: OM, para: 'para 2 E(i), E(iii)' },
  TAXI_50KM: { title: 'Local taxi up to 50 km a day', source: OM, para: 'para 2 E(i)' },
  TAXI_ACTUAL: { title: 'Local taxi at actual cost', source: OM, para: 'para 2 E(i)' },
  ROAD_MILEAGE: { title: 'Road mileage', source: OM, para: 'para 2 D(i), D(ii)' },
  FARE_ENTITLED: { title: 'Fare within entitled class', source: OM, para: 'para 2 A(i), A(ii), A(iii)(d)' },
  FARE_HIGHER_CLASS: { title: 'Travel above entitled class', source: OM, para: 'para 2 A(i)' },
  FARE_L5_AIR: { title: 'Air travel by Level 5 and below', source: BRIEF, para: '' },
  AIR_AGENT: { title: 'Air ticket booking agent', source: BRIEF, para: '' },
  ROAD_RAIL_CAP: { title: 'Road fare capped at the train fare', source: OM, para: 'para 2 A(iii)(b)' },
  BUS_CLASS: { title: 'Class of bus', source: OM, para: 'para 2 A(iii)(a)' },
  DA_MULTIPLIER: { title: 'Rise of 25% when DA reaches 50%', source: OM, para: 'para 2 D(ii), E(ii), E(iii), E(iv)' },
  LATE_CLAIM: { title: 'Claim made late', source: BRIEF, para: '' },
  ADVANCE_15D: { title: 'Advance to be adjusted in 15 days', source: BRIEF, para: '' },
  BOARDING_PASS: { title: 'Boarding passes', source: BRIEF, para: '' },
  OVERLAP: { title: 'Overlapping dates', source: APP, para: '' },
  LEAVE_COMBINED: { title: 'Leave combined with tour', source: APP, para: '' },
  TRAINING: { title: 'Officer on training', source: APP, para: '' },
  ROUTE_HQ: { title: 'Route and headquarters', source: APP, para: '' },
  HQ_SPELLING: { title: 'Headquarters written differently', source: APP, para: '' },
  OUTSIDE_TOUR: { title: 'Item outside the tour dates', source: APP, para: '' },
  IMPLAUSIBLE_DATES: { title: 'Unusually long journey or tour', source: APP, para: '' },
  CLAIM_DATE: { title: 'Date of the claim', source: APP, para: '' },
  AIR_REPORTING: { title: 'Flight: time away from the reporting time', source: SR71, para: '' },
  LOCAL_JOURNEY: { title: 'Journey within the city, duty place beyond 8 km', source: LOCAL, para: '' },
  DEPT_VEHICLE: { title: 'Department vehicle: no TA for the journey', source: 'office instruction', para: '' },
  LOCAL_WITHIN_8KM: { title: 'Duty place within 8 km of the office', source: 'SR 71 and SR 46', para: '' },
  HOTEL_SHARE: { title: 'Shared room: own share, up to own limit', source: OM, para: 'para 2 E(i), E(ii)' },
  GROUP_TICKET: { title: 'One ticket for the team: own share, within the entitled class', source: OM, para: 'para 2 A(i), A(ii)' },
  TEAM_DIFF: { title: 'Differs from the team trip', source: APP, para: '' },
  HOTEL_ADULTS: { title: 'More adults on the hotel bill than officers sharing', source: APP, para: '' },
}

/** 'Food slab — DoE OM 19030/1/2017-E.IV dt 13.07.2017, para 2 E(iv), E(v)' */
export function ruleLabel(id: RuleId): string {
  const r = RULES[id]
  return `${r.title} — ${r.source}${r.para ? `, ${r.para.startsWith('para') ? r.para : `para ${r.para}`}` : ''}`
}
