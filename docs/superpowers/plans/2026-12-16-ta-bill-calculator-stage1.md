# TA Bill Calculator — Stage 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A static, offline-only web app that works out a CCS tour TA bill for an officer, prints it on A4 with a QR code holding the claim, and lets the accounts section reload, recheck, pass and register it.

**Architecture:** A pure TypeScript rules engine in `src/rules` takes a `Claim` plus `Settings` and returns a `ClaimResult` (lines, flags, warnings, checklist, totals). Every rate and rule table lives in `src/rules/rates.ts` with effective dates. `src/codec` turns a claim into a compressed string (QR / `.tabill`), `src/register` keeps passed bills in IndexedDB and exports Excel, and `src/ui` holds the React screens, which only call the engine and never calculate.

**Tech Stack:** React 18 + TypeScript + Vite, Vitest + jsdom + Testing Library, lz-string, qrcode (make QR), qr-scanner (read QR), idb (IndexedDB), SheetJS `xlsx` (Excel), fake-indexeddb (tests only). Playwright (already installed in this machine) for the phone and A4 checks.

**Spec:** `docs/superpowers/specs/2026-12-16-ta-bill-calculator-stage1-spec.md`

## Global Constraints

- No backend, no login, no database server. Nothing leaves the browser: no analytics, no fonts/CDNs, no fetch to any other origin at runtime.
- React + TypeScript + Vite; Vitest for tests. Test first: every task writes its failing test before the code.
- `src/rules` is pure TypeScript: no React, no DOM, no `Date.now()`, no local time zone. "Today" is passed in.
- Every rate, limit, multiplier, class entitlement and agent list lives only in `src/rules/rates.ts`, each with an effective date. No rupee figure appears anywhere else in `src` except test files.
- 2017 base figures × 1.25 from 01.01.2024 (DA 50%). The multiplier belongs to a rate schedule, so a new schedule (8th CPC) or a new multiplier (DA 100%) is added as a new row and old dates keep their old answer.
- Money is held as whole paise (integers). Lines keep paise; only the final total is rounded to the nearest rupee (50 paise goes up), and that rounding is a setting (default on).
- Dates are `YYYY-MM-DD`, date-times are `YYYY-MM-DDTHH:mm` (Indian time, no zone). Shown on screen as `dd.mm.yyyy`, amounts as `Rs 5,118.75` (Indian grouping).
- Every line's reason is plain words and names its rule: a rule ID plus "DoE OM 19030/1/2017-E.IV dt 13.07.2017" and the Annexure paragraph, e.g. "para 2 E(iv)" (or the setting that drove it). Rules that come from the office brief and not from this OM say so.
- The printable bill is one component, `src/ui/print/PrintableBill.tsx`, fed only by props, so it can be swapped for the official form.
- QR payload = lz-string `compressToBase64` of the JSON. Too big for one QR → offer a `.tabill` file.
- Works on a 360 px wide phone; prints cleanly on A4.
- The claim data has `schemaVersion` and `kind: 'tour'` so transfer / training / LTC (Stage 4) and PFMS output can be added later. None of those are built now.

## Decisions I made where the spec is silent (please confirm or correct)

1. **Undecided flags.** A flag (Level ≤5 flying without permission, unapproved air agent) offers two amounts. Until someone decides, the line's "allowed" uses the *lower* amount and the total is marked **"Provisional — N decisions pending"**. The decision is recorded on the checker screen and saved with the passed bill.
2. **Level 9+ hotel without a bill** → Rs 0 allowed for that stay, with the reason and a checklist item.
3. **X-class city rule (TO CONFIRM)** defaults: on; base Rs 1000 *without* the 25% rise; cities = Delhi, Greater Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad, Ahmedabad, Pune (plus old names). It only applies when a bill is attached; without a bill the normal Level ≤8 limit applies.
4. **Hotel stay with several nights** → allowed = the smaller of amount paid and (sum of each night's limit). Each night uses the rate in force that night.
5. **Level 12–13 taxi ("up to 50 km a day")** → officer enters km. Up to 50 km: actual amount. Over 50 km: amount × 50 ÷ km, with the reason. No km entered: actual amount plus a warning to confirm it was within 50 km.
6. **Free meals and stay** is ONE tick for the whole tour (DoE OM dt 01.02.2018 para 3 covers free boarding and lodging together, and says only local travel can then be claimed). If only a meal or only the stay was free, the OM is silent, so the form tells the officer to claim that part by hand. Taxi on those days still uses the normal daily taxi limit.
7. **Road mileage (OM para 2 D(ii))** → own car or taxi: km × rate; auto or own two-wheeler: km × rate. The fare paid is NOT used for these (the OM gives a rate per km). If the officer types a state-notified rate per km (para 2 D(i)), it replaces the default. **Bus** → see item 14.
8. **On training** → in Stage 1 this only raises a "check manually — training rules come in Stage 4" warning.
9. **Checker uses its own settings** (from its browser) to recalculate. If the officer's settings were different, the checker lists that alongside the money differences.
10. **Rule references** carry the Annexure paragraph from the official OM (e.g. "para 2 E(iv)"), filled in `src/rules/ruleRefs.ts`. Rules that are in your brief but not in this OM (60-day limit, 15-day advance, air agents, Level 5 flying permission) say "office brief — not in this OM" and leave `para` empty.
11. **Train class order** (high → low). Regular trains: 1AC, 2AC, First Class, 3AC, AC Chair Car, Sleeper, Second Sitting. Premium trains (item 13): Executive, 1AC, 2AC, Chair Car, 3AC, Sleeper, Second Sitting.
12. **Submission date** defaults to today and can be edited; the 60-day and 15-day checks use it.
13. **Premium trains (OM para 2 A(ii)).** A journey on a Premium, Suvidha, Shatabdi, Rajdhani or Duronto train is marked `trainType: 'premium'`. Entitlement there: Level 12 and above Executive or AC-I; Levels 6–11 AC-II or Chair Car; Level 5 and below AC-III or Chair Car. The fare actually paid (flexi fare, tatkal charge) counts as the fare.
14. **Bus rules (OM para 2 A(iii)).** Place NOT connected by rail: AC bus for Level 6 and above, deluxe or ordinary bus for others (AC bus by Level 5 or below → a "decision" warning). Place connected by rail: any public transport, but the allowed amount is at most the train fare of the entitled class, which the officer enters. Without that fare the line is Rs 0 with a reason.
15. **Hotel GST (TO CONFIRM).** A separate "GST paid" field. When a bill is attached and `hotelGstOnTop` is on (default on), GST is allowed on top of the ceiling. Source: DoE OM 19030/2/2017-E.IV dt 29.06.2018 as described by two news sites; I could not read the original, so this is a setting marked TO CONFIRM.
16. **OM para 4** (earlier, higher entitlements are protected) cannot be known by the app. It is not applied, and a fixed footnote on the printout says so.
17. **Not built:** sea or steamer travel (para 2 C), the allowance for journeys on foot (para 2 E(iii)), international travel.

## Checked against the official OM (DoE OM 19030/1/2017-E.IV dt 13.07.2017, scanned PDF)

- **Matches the brief:** travel class by level (A(i)); daily hotel/taxi/food figures for every level (E(i)); food slabs 30/70/100 and "midnight to midnight, per day" (E(iv), E(v)); Rs 24 and Rs 12 per km (D(ii)); the 25% rise for each 50% DA step; effective from 01.07.2017 (so `rates.ts` starts there and throws for earlier dates).
- **Added after reading it:** premium trains (13), bus rules (14), taxi mileage without fare cap (7), taxi paperwork in the checklist (Task 8), the para 4 footnote (16).
- **Not in this OM:** the 60-day claim limit, 15-day advance adjustment, the Balmer Lawrie / Ashok Travels / IRCTC list, Level 5 flying with prior permission, and whether food hours use scheduled or actual times (your brief says scheduled). The OM also does not list the X-class cities or say what happens above 50 km for Level 12–13.

## Review Focus

1. **Arrival exactly at midnight** (e.g. arrive 21.01 00:00) — the 21st has 0 hours and must get no food line, not 30%. Test in Task 4.
2. **Arrival before departure, or blank times** — must show a clear form error and no amounts, never `NaN` or a crash. Test in Task 9.
3. **Tour across 31.12.2023 → 01.01.2024** — each day uses its own day's rate (800 then 1000 for Level 7 food). Test in Task 4 and Task 5.
4. **Phone set to another time zone** — results must not change, because no step uses local time. Test in Task 2 (run with `TZ=America/New_York`).
5. **A QR or file from a newer app version, or a damaged scan** — clear message ("This bill was made with a newer version" / "Could not read this code"), no crash. Test in Task 10.

---

## File map

```
ta-bill-calculator/
  index.html                      (CSP meta tag added at build time)
  vite.config.ts, vitest.setup.ts, tsconfig*.json, package.json
  scripts/e2e-check.mjs           (Playwright: no outside requests, phone width, A4 PDF)
  src/
    rules/                        PURE — no React, no DOM
      types.ts                    Claim, LineResult, Flag, Warning, ClaimResult …
      money.ts                    paise helpers, Indian formatting, rounding
      datetime.ts                 zone-free date maths, minutes away per day
      rates.ts                    ALL rates + effective dates + entitlements + agents + X-cities
      ruleRefs.ts                 rule ID → title, source, para
      settings.ts                 Settings type + defaults
      food.ts  hotel.ts  taxi.ts  mileage.ts  fares.ts
      warnings.ts  checklist.ts  validate.ts  calculate.ts
      fixtures.ts                 makeClaim() test builder
      *.test.ts                   next to each file; acceptance.test.ts = spec tests 1–4
    codec/
      codec.ts                    encode/decode, QR fit, printed snapshot, compare
      codec.test.ts
    register/
      register.ts                 IndexedDB (idb)
      overlap.ts                  pure overlap check
      excel.ts                    SheetJS workbook
      *.test.ts
    ui/
      App.tsx, useHashRoute.ts, useSettings.ts, format.ts
      officer/OfficerForm.tsx (+ JourneyRows, HotelRows, TaxiRows, OtherDetails)
      result/ResultView.tsx, WarningsList.tsx, Checklist.tsx
      print/PrintableBill.tsx, QrBlock.tsx, print.css
      checker/CheckerScreen.tsx, QrScan.tsx, DiffTable.tsx, DecisionPanel.tsx
      register/RegisterScreen.tsx
      settings/SettingsScreen.tsx
      *.test.tsx
```

---

### Task 1: Project scaffold

**Files:**
- Create: whole Vite project in `/home/user/ta-bill-calculator`, `vitest.setup.ts`, `src/smoke.test.ts`

**Interfaces:**
- Produces: `npm test` (vitest run), `npm run build`, `npm run preview`.

- [ ] **Step 1:** `git init`; `npm create vite@latest . -- --template react-ts` (keep existing `docs/`). Install runtime deps `lz-string qrcode qr-scanner idb` and SheetJS from its own registry: `npm i https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz` (the npm-registry `xlsx` is old and has known security issues; if that host is blocked here, stop and tell the user). Dev deps: `vitest jsdom @testing-library/react @testing-library/user-event @testing-library/jest-dom fake-indexeddb @types/qrcode`.
- [ ] **Step 2:** Configure Vitest in `vite.config.ts` (`environment: 'jsdom'`, `setupFiles: ['vitest.setup.ts']`, which imports `@testing-library/jest-dom/vitest` and `fake-indexeddb/auto`). Delete the Vite demo content and any remote font/link.
- [ ] **Step 3: Write the smoke test** `src/smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 4:** Run `npm test` → PASS; `npm run build` → succeeds.
- [ ] **Step 5: Commit** `chore: scaffold Vite React TS app with Vitest`.

---

### Task 2: Money and date helpers

**Files:**
- Create: `src/rules/money.ts`, `src/rules/datetime.ts`, `src/rules/money.test.ts`, `src/rules/datetime.test.ts`

**Interfaces:**
- Produces:
  - `type Paise = number` (also re-exported from `types.ts` in Task 4)
  - `rupeesToPaise(r: number | string): Paise` (rounds to nearest paisa; `'2812.5'` → `281250`)
  - `percentOf(amount: Paise, pct: number): Paise` (rounded to paisa)
  - `scale(amount: Paise, factor: number): Paise` (rounded to paisa)
  - `roundToRupee(p: Paise): Paise` (half up)
  - `formatRupees(p: Paise): string` → `'Rs 5,118.75'`, `'Rs 1,00,000.00'`
  - `type LocalDate = string; type LocalDateTime = string`
  - `toMinutes(dt: LocalDateTime): number`, `dateOf(dt): LocalDate`, `addDays(d: LocalDate, n: number): LocalDate`, `daysBetween(a: LocalDate, b: LocalDate): number`, `formatDate(d: LocalDate): string` (`'18.01.2026'`)
  - `minutesAwayPerDay(start: LocalDateTime, end: LocalDateTime): { date: LocalDate; minutes: number }[]` — one entry per calendar day touched, days with 0 minutes left out.

- [ ] **Step 1: Write failing tests**

```ts
expect(rupeesToPaise('937.50')).toBe(93750)
expect(percentOf(56250, 30)).toBe(16875)          // 30% of 562.50 = 168.75
expect(scale(33800, 1.25)).toBe(42250)
expect(roundToRupee(511875)).toBe(511900)
expect(roundToRupee(511849)).toBe(511800)
expect(roundToRupee(511850)).toBe(511900)
expect(formatRupees(511875)).toBe('Rs 5,118.75')
expect(formatRupees(10000000)).toBe('Rs 1,00,000.00')

expect(minutesAwayPerDay('2026-01-18T14:00', '2026-01-20T10:00')).toEqual([
  { date: '2026-01-18', minutes: 600 },
  { date: '2026-01-19', minutes: 1440 },
  { date: '2026-01-20', minutes: 600 },
])
expect(minutesAwayPerDay('2026-01-20T08:00', '2026-01-21T00:00')).toEqual([
  { date: '2026-01-20', minutes: 960 },            // 21st has 0 minutes: no entry
])
expect(daysBetween('2026-01-20', '2026-03-21')).toBe(60)
```

- [ ] **Step 2:** Run `npx vitest run src/rules` → FAIL (modules missing).
- [ ] **Step 3: Implement** both files. Use `Date.UTC` for all arithmetic so the machine's time zone never matters; never `new Date(string)`.
- [ ] **Step 4:** Run `npx vitest run src/rules` → PASS, then `TZ=America/New_York npx vitest run src/rules` → PASS (Review Focus 4).
- [ ] **Step 5: Commit** `feat(rules): paise and zone-free date helpers`.

---

### Task 3: Rates file, rule references and settings

**Files:**
- Create: `src/rules/rates.ts`, `src/rules/ruleRefs.ts`, `src/rules/settings.ts`, `src/rules/rates.test.ts`

**Interfaces:**
- Produces (`rates.ts`):
  - `RATES_VERSION = 'rates-2024-01-01'`
  - `RATE_SCHEDULES: RateSchedule[]` — one schedule now: `{ id: '7CPC-2017', effectiveFrom: '2017-07-01', source: 'DoE OM 19030/1/2017-E.IV dt 13.07.2017', bands: LevelBand[], mileageBasePerKm: { car: 2400, twoWheeler: 1200 }, multipliers: [{ from: '2017-07-01', factor: 1, note: 'base' }, { from: '2024-01-01', factor: 1.25, note: 'DA reached 50%' }] }`
  - `LevelBand = { minLevel: number; maxLevel: number; hotel: Paise; taxi: { kind: 'perDay'; base: Paise } | { kind: 'kmCap'; km: 50 } | { kind: 'actual' }; food: Paise }` with the five bands from the spec (base 2017 figures in paise).
  - `TRAVEL_ENTITLEMENTS: { effectiveFrom; bands: { minLevel; maxLevel; airMax: 'business' | 'economy' | null; trainMax: TrainClass; premiumTrainMax: TrainClass }[] }[]` — ≥14 business/1AC/EC, 12–13 economy/1AC/EC, 6–11 economy/2AC/2AC, ≤5 null/FC/CC. (`premiumTrainMax` is for Premium/Shatabdi/Rajdhani/Duronto trains, OM para 2 A(ii).)
  - `TRAIN_CLASS_ORDER = { regular: ['1AC','2AC','FC','3AC','CC','SL','2S'], premium: ['EC','1AC','2AC','CC','3AC','SL','2S'] }`, `AIR_CLASS_ORDER = ['business','economy']` (`club` counts as business).
  - `AUTHORISED_AIR_AGENTS = { effectiveFrom: '2017-07-01', names: ['Balmer Lawrie', 'Ashok Travels', 'IRCTC'] }`
  - `X_CLASS_HOTEL = { toConfirm: true, baseLimit: 100000, maxLevel: 8, defaultApplyMultiplier: false, defaultCities: [...] }` (cities + aliases: Bombay, Bangalore, Madras, Calcutta, New Delhi)
  - `getDailyRates(level: number, date: LocalDate, schedules = RATE_SCHEDULES): { scheduleId; multiplier: number; hotel: Paise; taxi: TaxiRule; food: Paise; mileagePerKm: { car: Paise; twoWheeler: Paise } }` — picks the schedule and multiplier in force on `date`, returns figures already multiplied.
  - `getEntitlement(level: number, date: LocalDate): { airMax: AirClass | null; trainMax: TrainClass; premiumTrainMax: TrainClass }`
- Produces (`ruleRefs.ts`): `type RuleId = 'FOOD_SLAB' | 'HOTEL_LIMIT' | 'HOTEL_BILL_L9' | 'HOTEL_XCITY' | 'FREE_BOARD' | 'TAXI_LIMIT' | 'TAXI_50KM' | 'TAXI_ACTUAL' | 'ROAD_MILEAGE' | 'FARE_ENTITLED' | 'FARE_HIGHER_CLASS' | 'FARE_L5_AIR' | 'AIR_AGENT' | 'DA_MULTIPLIER' | 'LATE_CLAIM' | 'ADVANCE_15D' | 'BOARDING_PASS' | 'OVERLAP' | 'LEAVE_COMBINED' | 'TRAINING' | 'ROUTE_HQ' | 'OUTSIDE_TOUR' | 'ROAD_RAIL_CAP' | 'BUS_CLASS' | 'HOTEL_GST'`; `RULES: Record<RuleId, { title: string; source: string; para: string }>` (`para` filled from the OM: FOOD_SLAB 'para 2 E(iv), E(v)'; HOTEL_LIMIT 'para 2 E(i), E(ii)'; HOTEL_BILL_L9 'para 2 E(ii)'; HOTEL_XCITY 'para 2 E(ii) — TO CONFIRM'; TAXI_LIMIT 'para 2 E(i), E(iii)'; TAXI_50KM and TAXI_ACTUAL 'para 2 E(i)'; ROAD_MILEAGE 'para 2 D(i), D(ii)'; FARE_ENTITLED 'para 2 A(i), A(ii), A(iii)(d)'; FARE_HIGHER_CLASS 'para 2 A(i)'; BUS_CLASS 'para 2 A(iii)(a)'; ROAD_RAIL_CAP 'para 2 A(iii)(b)'; DA_MULTIPLIER 'para 2 D(ii), E(ii), E(iii), E(iv)'. FREE_BOARD has source 'DoE OM 19030/1/2017-E.IV dt 01.02.2018', para '3'. HOTEL_GST has source 'DoE OM 19030/2/2017-E.IV dt 29.06.2018 — TO CONFIRM, original not read'. FARE_L5_AIR, AIR_AGENT, LATE_CLAIM, ADVANCE_15D, BOARDING_PASS have source 'office brief — not in this OM' and `para: ''`; OVERLAP, ROUTE_HQ, OUTSIDE_TOUR, LEAVE_COMBINED, TRAINING are app checks); `ruleLabel(id): string` → `'Food slab — DoE OM 19030/1/2017-E.IV dt 13.07.2017'`.
- Produces (`settings.ts`): `Settings = { roundTotal: boolean; xClass: { enabled: boolean; applyMultiplier: boolean; cities: string[] }; qrMaxVersion: number; hotelGstOnTop: boolean }`, `DEFAULT_SETTINGS` (true; enabled true, multiplier false, default cities; 25; hotelGstOnTop true — TO CONFIRM), `isXClassCity(city: string, s: Settings): boolean` (trim, case-insensitive).

- [ ] **Step 1: Write failing tests**

```ts
const l7 = getDailyRates(7, '2026-01-18')
expect([l7.hotel, l7.food, l7.taxi]).toEqual([93750, 100000, { kind: 'perDay', limit: 28125 }])
const l10 = getDailyRates(10, '2026-01-18')
expect([l10.hotel, l10.taxi, l10.food]).toEqual([281250, { kind: 'perDay', limit: 42250 }, 112500])
expect(getDailyRates(7, '2023-12-31').food).toBe(80000)
expect(getDailyRates(7, '2024-01-01').food).toBe(100000)
expect(getDailyRates(13, '2026-01-18').taxi).toEqual({ kind: 'kmCap', km: 50 })
expect(getDailyRates(14, '2026-01-18').taxi).toEqual({ kind: 'actual' })
expect(getDailyRates(5, '2026-01-18').mileagePerKm).toEqual({ car: 3000, twoWheeler: 1500 })
// adding a future row does not change old answers
const future = [...RATE_SCHEDULES.slice(0, -1), { ...RATE_SCHEDULES[0], multipliers: [...RATE_SCHEDULES[0].multipliers, { from: '2027-01-01', factor: 1.5, note: 'test' }] }]
expect(getDailyRates(7, '2026-01-18', future).food).toBe(100000)
expect(getDailyRates(7, '2027-01-01', future).food).toBe(120000)
expect(() => getDailyRates(19, '2026-01-18')).toThrow(/level/i)
expect(() => getDailyRates(7, '2017-06-30')).toThrow(/no rates/i)
expect(isXClassCity(' bangalore ', DEFAULT_SETTINGS)).toBe(true)
expect(isXClassCity('Kochi', DEFAULT_SETTINGS)).toBe(false)
expect(getEntitlement(7, '2026-01-18')).toMatchObject({ airMax: 'economy', trainMax: '2AC', premiumTrainMax: '2AC' })
expect(getEntitlement(12, '2026-01-18')).toMatchObject({ trainMax: '1AC', premiumTrainMax: 'EC' })
expect(getEntitlement(5, '2026-01-18')).toMatchObject({ airMax: null, trainMax: 'FC', premiumTrainMax: 'CC' })
expect(DEFAULT_SETTINGS.hotelGstOnTop).toBe(true)
expect(RULES.FOOD_SLAB.para).toMatch(/E\(v\)/)
```

- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3: Implement** the three files with the values listed above.
- [ ] **Step 4:** Run → PASS. Also add `src/rules/ratesOnlyHere.test.ts`: it loads every non-test `.ts`/`.tsx` file under `src/` as raw text (`import.meta.glob` with `query: '?raw'`), strips CSS files, and fails if a rupee literal from the rate tables (`93750|281250|7500|4500|2250|1.25|2400|1200`) appears anywhere except `src/rules/rates.ts` and `src/rules/fixtures.ts` — this keeps rates in one file.
- [ ] **Step 5: Commit** `feat(rules): rates with effective dates, rule refs, settings`.

---

### Task 4: Claim types, test builder and food allowance

**Files:**
- Create: `src/rules/types.ts`, `src/rules/fixtures.ts`, `src/rules/food.ts`, `src/rules/food.test.ts`

**Interfaces:**
- Produces (`types.ts`):

```ts
export type Mode = 'air' | 'train' | 'road'
export type AirClass = 'business' | 'club' | 'economy'
export type TrainClass = '1AC' | '2AC' | 'FC' | '3AC' | 'CC' | 'SL' | '2S' | 'EC'
export type RoadKind = 'acBus' | 'bus' | 'ownCar' | 'taxi' | 'auto' | 'ownTwoWheeler'
export interface Officer { name: string; designation: string; employeeId: string; payLevel: number; basicPay: Paise; headquarters: string }
export interface Journey { id: string; from: string; to: string; mode: Mode; travelClass: AirClass | TrainClass | RoadKind;
  departure: LocalDateTime; arrival: LocalDateTime; farePaid: Paise; ticketNo: string;
  bookingAgent?: string; boardingPassAttached?: boolean;           // air
  entitledClassFare?: Paise;                                       // higher class, or Level ≤5 air: entitled train fare
  airPermission?: 'yes' | 'no';                                    // Level ≤5 air
  km?: number; notifiedRatePerKm?: Paise;                          // road
  trainType?: 'regular' | 'premium'; railConnected?: boolean }     // premium = Shatabdi etc.; railConnected = road between rail-connected places
export interface HotelStay { id: string; checkIn: LocalDate; checkOut: LocalDate; amountPaid: Paise; hotelName: string; city: string; billAttached: boolean; gstPaid?: Paise }
export interface TaxiDay { id: string; date: LocalDate; amount: Paise; vehicleNo: string; km?: number }
export interface OtherDetails { freeMealsAndStay: boolean; advance: Paise; leaveCombined: boolean; onTraining: boolean }
export type Decision = 'allow' | 'restrict'
export interface Claim { schemaVersion: 1; kind: 'tour'; claimId: string; createdOn: LocalDate; submittedOn: LocalDate;
  officer: Officer; journeys: Journey[]; hotelStays: HotelStay[]; localTaxi: TaxiDay[]; other: OtherDetails;
  decisions: Record<string, Decision> }
export type LineCategory = 'fare' | 'food' | 'hotel' | 'taxi'
export interface LineResult { id: string; category: LineCategory; date?: LocalDate; label: string; claimed: Paise; allowed: Paise; reason: string; ruleId: RuleId; flagId?: string }
export interface Flag { id: string; lineId: string; ruleId: RuleId; question: string;
  options: { choice: Decision; label: string; amount: Paise }[]; provisional: Decision; decided?: Decision }
export interface Warning { code: RuleId; severity: 'info' | 'warning' | 'decision'; message: string }
export interface ChecklistItem { id: string; text: string }
export interface ValidationError { field: string; message: string }
export interface ClaimResult { errors: ValidationError[]; lines: LineResult[]; flags: Flag[]; warnings: Warning[]; checklist: ChecklistItem[];
  subtotals: Record<LineCategory, Paise>; totalClaimed: Paise; totalAllowedExact: Paise; totalAllowed: Paise;
  advance: Paise; netPayable: Paise; provisional: boolean; engineVersion: string; ratesVersion: string; settingsUsed: Settings }
```

- Produces (`fixtures.ts`): `makeClaim(overrides?: DeepPartial<Claim>): Claim` (Level 7, HQ Kochi, empty lists), `test1Claim(): Claim` (spec test 1: Kochi→Bengaluru 2AC 18.01 14:00 → 19.01 06:00, return 19.01 20:00 → 20.01 10:00, fares 0; hotel 18.01–20.01 Rs 2400 no bill, Bengaluru; taxi 18/19/20 Rs 300 each; submittedOn 2026-01-25). Also `journey(o?)`, `trainJourney(o?)`, `airJourney(o?)`, `level5AirClaim()` (spec test 2: Level 5, air Rs 6000, no permission, entitled train fare Rs 2500, agent Balmer Lawrie) and `sameDay(dep, arr)` (one journey on 02.02.2026). The short names `j`, `air`, `train`, `level`, `stay` in test sketches below stand for these builders.
- Produces (`food.ts`): `foodLines(claim: Claim): LineResult[]` — tour period = earliest departure to latest arrival; one line per day from `minutesAwayPerDay`; slab `< 360` min → 30, `360..720` → 70, `> 720` → 100; rate from `getDailyRates(level, day)`; `freeMealsAndStay` → allowed 0 with `FREE_BOARD`. `claimed` = `allowed` before free-meal cut (food is a lump sum). Reason, e.g. `'Away 10 h 0 min on 18.01.2026 (6 to 12 hours) → 70% of Rs 1,000.00 = Rs 700.00'`. Line id `food:<date>`.

- [ ] **Step 1: Write failing tests**

```ts
const amounts = (c: Claim) => foodLines(c).map(l => l.allowed)
expect(amounts(test1Claim())).toEqual([70000, 100000, 70000])        // spec test 1 food = 2400
const sameDay = (dep: string, arr: string) => makeClaim({ journeys: [j('2026-02-02T' + dep, '2026-02-02T' + arr)] })
expect(amounts(sameDay('09:00', '13:00'))).toEqual([30000])           // spec test 3: 4 h → 30%
expect(amounts(sameDay('08:00', '20:00'))).toEqual([70000])           // spec test 3: exactly 12 h → 70%
expect(amounts(sameDay('08:00', '14:00'))).toEqual([70000])           // exactly 6 h → 70%
expect(amounts(sameDay('08:00', '20:01'))).toEqual([100000])          // over 12 h → 100%
expect(amounts(makeClaim({ journeys: [j('2026-01-20T08:00', '2026-01-21T00:00')] }))).toEqual([100000]) // Review Focus 1
expect(amounts(makeClaim({ journeys: [j('2023-12-31T08:00', '2024-01-01T20:00')] }))).toEqual([80000, 100000]) // Review Focus 3
const free = foodLines(makeClaim({ ...test1Claim(), other: { ...test1Claim().other, freeMealsAndStay: true } }))
expect(free.map(l => l.allowed)).toEqual([0, 0, 0]); expect(free[0].ruleId).toBe('FREE_BOARD')
expect(foodLines(test1Claim())[0].reason).toMatch(/70%.*Rs 1,000\.00.*Rs 700\.00/)
expect(foodLines(test1Claim())[0].ruleId).toBe('FOOD_SLAB')
```

- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS.
- [ ] **Step 5: Commit** `feat(rules): claim types and food allowance by calendar day`.

---

### Task 5: Hotel

**Files:** Create `src/rules/hotel.ts`, `src/rules/hotel.test.ts`

**Interfaces:**
- Produces: `hotelLines(claim: Claim, settings: Settings): LineResult[]` — one line per stay, id `hotel:<stayId>`. Limit = sum over nights (check-in date up to the night before check-out) of that night's limit. Night limit: `getDailyRates().hotel`, except Level ≤ `X_CLASS_HOTEL.maxLevel`, X-class on, city is X-class **and** bill attached → `baseLimit` (× multiplier only if `applyMultiplier`). Level ≥9 without bill → 0 (`HOTEL_BILL_L9`). `freeMealsAndStay` → 0 (`FREE_BOARD`). Allowed = min(paid, limit). Reason, e.g. `'2 nights × limit Rs 937.50 = Rs 1,875.00; paid Rs 2,400.00 → Rs 1,875.00 (Level 8 and below may self-certify)'`.
  GST: when `settings.hotelGstOnTop`, a bill is attached and the stay is not free, `allowed += gstPaid` and the reason adds `'+ GST Rs x (HOTEL_GST)'`. `amountPaid` means the room charge without GST; the ceiling is applied to it alone.

- [ ] **Step 1: Write failing tests**

```ts
expect(hotelLines(test1Claim(), DEFAULT_SETTINGS)[0].allowed).toBe(187500)      // spec test 1
stay({ amountPaid: 150000 })                       → allowed 150000 (paid below limit)
level(10), stay({ billAttached: false })            → allowed 0, ruleId 'HOTEL_BILL_L9'
level(10), stay({ billAttached: true, amountPaid: 600000 }) → 562500
level(7), city 'Mumbai', bill true, paid 300000     → 200000 (1000 × 2, multiplier off), ruleId 'HOTEL_XCITY'
same with settings.xClass.applyMultiplier = true   → 250000
same with billAttached false                       → 187500 (normal limit)
same with settings.xClass.enabled = false          → 187500
stay 2023-12-31 → 2024-01-02, level 7, paid 500000 → 75000 + 93750 = 168750
freeMealsAndStay true                               → 0, ruleId 'FREE_BOARD'
level 10, bill true, paid 600000, gstPaid 50000          → 562500 + 50000 = 612500
same with settings.hotelGstOnTop = false                 → 562500
level 7, no bill, gstPaid 100000                         → GST ignored (self-certified claim has no GST bill)
```

- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(rules): hotel limits, bills and X-class setting`.

---

### Task 6: Local taxi and road mileage

**Files:** Create `src/rules/taxi.ts`, `src/rules/mileage.ts`, `src/rules/taxi.test.ts`, `src/rules/mileage.test.ts`

**Interfaces:**
- Produces: `taxiLines(claim: Claim): LineResult[]` (id `taxi:<id>`). `perDay` → min(amount, limit) (`TAXI_LIMIT`); `kmCap` → km ≤ 50 or missing: amount; km > 50: `round(amount × 50 / km)` (`TAXI_50KM`); `actual` → amount (`TAXI_ACTUAL`). Not affected by `freeMealsAndStay`.
- Produces: `roadFare(journey: Journey, level: number): { allowed: Paise; reason: string; ruleId: RuleId; warnings: Warning[] }` — `ownCar` and `taxi`: km × car rate; `auto` and `ownTwoWheeler`: km × two-wheeler rate (the fare paid is not used; OM para 2 D(ii)). Rate: `notifiedRatePerKm` if given, else the default on the departure date. `bus`/`acBus`: fare paid, except when `railConnected` — then `min(farePaid, entitledClassFare)` with `ROAD_RAIL_CAP` (no `entitledClassFare` → 0 and a warning to enter it). `acBus` on a journey not connected by rail by Level 5 or below → warning code `BUS_CLASS`, severity `decision`. Missing km where needed → allowed 0 and reason "km not entered".

- [ ] **Step 1: Write failing tests**

```ts
expect(taxiLines(test1Claim()).map(l => l.allowed)).toEqual([28125, 28125, 28125])   // spec test 1 = 843.75
level(13), taxi { amount: 200000, km: 40 } → 200000;  { km: 80 } → 125000;  no km → 200000
level(14), taxi { amount: 900000 } → 900000
const t4 = { ...test1Claim(), other: { ...test1Claim().other, freeMealsAndStay: true } }
expect(taxiLines(t4).map(l => l.allowed)).toEqual([28125, 28125, 28125])             // spec test 4 (taxi still allowed)
roadFare({ travelClass: 'ownCar', km: 100, departure: '2026-01-18T08:00' }, 7)       → 300000 (Rs 30/km)
roadFare({ travelClass: 'ownTwoWheeler', km: 100 }, 7)                               → 150000 (Rs 15/km)
roadFare({ travelClass: 'taxi', km: 100, farePaid: 250000 }, 7)                      → 300000 (km × rate; fare paid not used)
roadFare({ travelClass: 'ownCar', km: 100, notifiedRatePerKm: 1800 }, 7)             → 180000
roadFare({ travelClass: 'ownCar', km: 100, departure: '2023-06-01T08:00' }, 7)       → 240000
roadFare({ travelClass: 'bus', farePaid: 90000, railConnected: false }, 7)            → 90000
roadFare({ travelClass: 'bus', farePaid: 90000, railConnected: true, entitledClassFare: 70000 }, 7) → 70000, ruleId 'ROAD_RAIL_CAP'
roadFare({ travelClass: 'bus', farePaid: 90000, railConnected: true }, 7)             → 0 and a warning
roadFare({ travelClass: 'acBus', farePaid: 90000, railConnected: false }, 5)          → warning 'BUS_CLASS' (severity 'decision'); the same at Level 7 → no warning
```

- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(rules): local taxi limits and road mileage`.

---

### Task 7: Fares, class entitlement and flags

**Files:** Create `src/rules/fares.ts`, `src/rules/fares.test.ts`

**Interfaces:**
- Consumes: `getEntitlement`, `TRAIN_CLASS_ORDER`, `AIR_CLASS_ORDER`, `AUTHORISED_AIR_AGENTS`, `roadFare`.
- Produces: `fareLines(claim: Claim): { lines: LineResult[]; flags: Flag[]; warnings: Warning[] }` (line id `fare:<journeyId>`):
  - train/air at or below entitled class → actual fare (`FARE_ENTITLED`). Train rank uses `TRAIN_CLASS_ORDER[journey.trainType ?? 'regular']` against `trainMax` (regular) or `premiumTrainMax` (premium). Class `EC` on a regular train is a validation error (Task 9).
  - above entitled class → `min(farePaid, entitledClassFare)` (`FARE_HIGHER_CLASS`); no `entitledClassFare` → 0 and a warning "enter the entitled-class fare".
  - Level ≤5 air: `airPermission === 'yes'` → actual (`FARE_L5_AIR`). Otherwise a flag id `<journeyId>:L5_AIR`, options `allow` = farePaid, `restrict` = entitledClassFare (0 if blank, plus warning); `provisional: 'restrict'`. Reason shows both figures: `'Air fare Rs 6,000.00; entitled train fare Rs 2,500.00. Flight not allowed in advance — for the sanctioning authority to decide.'`
  - air with agent not matching an authorised name (case-insensitive "contains") → flag `<journeyId>:AIR_AGENT`, `allow` = the amount worked out above, `restrict` = 0, provisional `restrict`.
  - The line's `allowed` = amount for `claim.decisions[flag.id] ?? flag.provisional`; `flag.decided` set when present. When two flags hit one line, `restrict` on either wins.
  - road → `roadFare` (its warnings are added to the returned `warnings`).

- [ ] **Step 1: Write failing tests**

```ts
// spec test 2
const c2 = makeClaim({ officer: { payLevel: 5 }, journeys: [air({ farePaid: 600000, airPermission: 'no', entitledClassFare: 250000, bookingAgent: 'Balmer Lawrie' })] })
const r = fareLines(c2)
expect(r.flags).toHaveLength(1)
expect(r.flags[0].options.map(o => o.amount)).toEqual([600000, 250000])
expect(r.lines[0].reason).toMatch(/Rs 6,000\.00.*Rs 2,500\.00/)
expect(r.lines[0].allowed).toBe(250000)
expect(fareLines({ ...c2, decisions: { [r.flags[0].id]: 'restrict' } }).lines[0].allowed).toBe(250000)
expect(fareLines({ ...c2, decisions: { [r.flags[0].id]: 'allow' } }).lines[0].allowed).toBe(600000)
level 5 air, airPermission 'yes'                         → 600000, no flags
level 7 train '3AC' farePaid 90000                        → 90000 (lower class: actual)
level 7 train '1AC' farePaid 300000, entitledClassFare 180000 → 180000, ruleId 'FARE_HIGHER_CLASS'
level 7 train '1AC' without entitledClassFare             → 0 and a warning
level 12 air 'business' 2000000, entitledClassFare 800000 → 800000
level 14 air 'club'                                       → actual
level 7 air, agent 'MakeMyTrip'                           → flag ':AIR_AGENT', allowed 0 provisional; with decision 'allow' → actual
level 7 air, agent 'irctc air'                            → no flag
level 7 premium train 'CC' farePaid 120000                 → 120000 (Shatabdi chair car = AC-II level)
level 7 premium train 'EC' 250000, entitledClassFare 180000 → 180000, ruleId 'FARE_HIGHER_CLASS'
level 12 premium train 'EC'                                → actual fare
level 5 premium train '2AC' 150000, entitledClassFare 90000 → 90000
```

- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(rules): fares by entitlement with sanction flags`.

---

### Task 8: Warnings and document checklist

**Files:** Create `src/rules/warnings.ts`, `src/rules/checklist.ts`, `src/rules/warnings.test.ts`, `src/rules/checklist.test.ts`

**Interfaces:**
- Produces: `claimWarnings(claim: Claim): Warning[]` with these codes:
  - `LATE_CLAIM` — `daysBetween(last arrival date, submittedOn) > 60` (exactly 60 → no warning).
  - `ADVANCE_15D` — advance > 0: info "Adjustment bill due by <return + 15 days>"; severity `warning` if submittedOn is later.
  - `BOARDING_PASS` — each air journey without `boardingPassAttached`.
  - `OVERLAP` — journeys overlapping in time; hotel stays sharing a night; two taxi entries on one date.
  - `LEAVE_COMBINED` — severity `decision`, "Leave combined with tour — needs a manual decision".
  - `TRAINING` — severity `decision`, "Training rules are not in this version — check manually".
  - `ROUTE_HQ` — first `from` or last `to` is not the headquarters (trim, case-insensitive).
  - `OUTSIDE_TOUR` — a hotel night or taxi date outside the tour dates.
- Produces: `documentChecklist(claim: Claim, lines: LineResult[], flags: Flag[]): ChecklistItem[]` — tickets for every journey (with PNR), boarding passes for air, hotel bills (Level ≥9, or X-class rate used), self-certificate (Level ≤8 hotel without bill), entitled-fare screenshot from the railway / airline website (higher class, and Level ≤5 air), prior permission copy (Level ≤5 air with `'yes'`), taxi: Level 8 and below a self-certificate giving period of travel and vehicle number (para 2 E(iii)), Level 9 and above receipts; hotel GST invoice when GST is claimed; for a bus between rail-connected places, the entitled-class train fare screenshot, advance sanction copy, leave sanction (leave combined).

- [ ] **Step 1: Write failing tests** — one test per code above (positive and negative), including: arrival 20.01.2026, submitted 21.03.2026 (60 days) → no `LATE_CLAIM`; 22.03.2026 → `LATE_CLAIM`. Advance with return 20.01.2026 → message contains `04.02.2026`. Two stays 18–20 and 19–21 → `OVERLAP`; 18–20 and 20–22 → none. Checklist for `test1Claim()` contains "hotel self-certificate" and "taxi self-certificate" and no "hotel bill"; a Level 10 claim with a bill contains "hotel bill" and "taxi receipts".
- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(rules): warnings and document checklist`.

---

### Task 9: Validation, totals and the single entry point

**Files:** Create `src/rules/validate.ts`, `src/rules/calculate.ts`, `src/rules/index.ts`, `src/rules/validate.test.ts`, `src/rules/acceptance.test.ts`

**Interfaces:**
- Produces: `validateClaim(claim: Claim): ValidationError[]` — level 1–18 whole number; at least one journey; each journey has times, arrival after departure; check-out after check-in; no negative amounts; required text fields; class `EC` only when `trainType` is `'premium'`. Field paths like `journeys.0.arrival`.
- Produces: `ENGINE_VERSION = '1.0.0'`; `calculateClaim(claim: Claim, settings: Settings): ClaimResult` — if errors, returns them with empty lines and zero totals; else merges fare/food/hotel/taxi lines (in that order), flags, warnings, checklist; `totalAllowedExact` = sum; `totalAllowed` = `roundToRupee` when `settings.roundTotal`; `netPayable = totalAllowed − advance`; `provisional` = any flag without a decision.
- `src/rules/index.ts` re-exports the public API; UI imports only from `src/rules`.

- [ ] **Step 1: Write failing tests** (`acceptance.test.ts` = spec tests 1–4)

```ts
// Spec test 1
const r1 = calculateClaim(test1Claim(), DEFAULT_SETTINGS)
expect(r1.subtotals).toEqual({ fare: 0, food: 240000, hotel: 187500, taxi: 84375 })
expect(r1.totalAllowedExact).toBe(511875)
expect(r1.totalAllowed).toBe(511900)
expect(calculateClaim(test1Claim(), { ...DEFAULT_SETTINGS, roundTotal: false }).totalAllowed).toBe(511875)
// Spec test 2
const r2 = calculateClaim(level5AirClaim(), DEFAULT_SETTINGS)
expect(r2.provisional).toBe(true); expect(r2.subtotals.fare).toBe(250000)
// Spec test 3 — same-day 4 h and exactly 12 h
expect(calculateClaim(sameDay('09:00','13:00'), DEFAULT_SETTINGS).subtotals.food).toBe(30000)
expect(calculateClaim(sameDay('08:00','20:00'), DEFAULT_SETTINGS).subtotals.food).toBe(70000)
// Spec test 4
const r4 = calculateClaim(withFreeBoard(test1Claim()), DEFAULT_SETTINGS)
expect([r4.subtotals.food, r4.subtotals.hotel, r4.subtotals.taxi]).toEqual([0, 0, 84375])
// Every line names a rule
for (const l of r1.lines) expect(RULES[l.ruleId]).toBeDefined()
// Review Focus 2
const bad = calculateClaim(makeClaim({ journeys: [j('2026-01-20T10:00', '2026-01-18T14:00')] }), DEFAULT_SETTINGS)
expect(bad.errors[0].field).toBe('journeys.0.arrival'); expect(bad.lines).toEqual([])
// Executive class only on premium trains
expect(calculateClaim(makeClaim({ journeys: [trainJourney({ travelClass: 'EC', trainType: 'regular' })] }), DEFAULT_SETTINGS).errors[0].field).toBe('journeys.0.travelClass')
// Advance
expect(calculateClaim({ ...test1Claim(), other: { ...test1Claim().other, advance: 300000 } }, DEFAULT_SETTINGS).netPayable).toBe(211900)
```

- [ ] **Steps 2–4:** FAIL → implement → PASS. Run the whole suite: `npm test`.
- [ ] **Step 5: Commit** `feat(rules): validation, totals, rounding setting; spec tests 1-4`.

---

### Task 10: Claim codec — QR text, `.tabill` file, comparison

**Files:** Create `src/codec/codec.ts`, `src/codec/codec.test.ts`

**Interfaces:**
- Produces:
  - `PrintedSnapshot = { engineVersion: string; ratesVersion: string; settings: Settings; totalAllowed: Paise; lines: { id: string; allowed: Paise }[] }`
  - `BillPayload = { v: 1; claim: Claim; printed: PrintedSnapshot }`
  - `snapshotOf(result: ClaimResult): PrintedSnapshot`
  - `encodeBill(p: BillPayload): string` → `'TAB1:' + LZString.compressToBase64(JSON.stringify(p))`
  - `decodeBill(text: string): { ok: true; payload: BillPayload } | { ok: false; reason: 'notABill' | 'damaged' | 'newerVersion' }`; also runs `migrateClaim(raw)` (identity for schemaVersion 1; hook for Stage 4).
  - `qrFit(text: string, maxVersion: number): { fits: boolean; version?: number }` via `QRCode.create(text, { errorCorrectionLevel: 'M' })`.
  - `tabillFileName(claim: Claim): string` → `'TA-<employeeId>-<first date>.tabill'`; file content = the same `encodeBill` text.
  - `compareWithPrinted(printed: PrintedSnapshot, fresh: ClaimResult, checkerSettings: Settings): { same: boolean; lineDiffs: { id; label; printed: Paise | null; recalculated: Paise | null }[]; totalDiff: { printed; recalculated } | null; settingDiffs: string[] }`

- [ ] **Step 1: Write failing tests**

```ts
const r = calculateClaim(test1Claim(), DEFAULT_SETTINGS)
const text = encodeBill({ v: 1, claim: test1Claim(), printed: snapshotOf(r) })
const back = decodeBill(text); expect(back.ok && back.payload.claim).toEqual(test1Claim())
expect(compareWithPrinted(snapshotOf(r), calculateClaim(test1Claim(), DEFAULT_SETTINGS), DEFAULT_SETTINGS).same).toBe(true)
// tampered printed figure is caught
const tampered = { ...snapshotOf(r), totalAllowed: 600000 }
expect(compareWithPrinted(tampered, r, DEFAULT_SETTINGS).totalDiff).toEqual({ printed: 600000, recalculated: 511900 })
expect(compareWithPrinted(snapshotOf(r), r, { ...DEFAULT_SETTINGS, roundTotal: false }).settingDiffs).toHaveLength(1)
expect(qrFit(text, 25).fits).toBe(true)
expect(qrFit(text + 'x'.repeat(5000), 25).fits).toBe(false)
expect(decodeBill('hello')).toEqual({ ok: false, reason: 'notABill' })
expect(decodeBill('TAB1:@@@@')).toEqual({ ok: false, reason: 'damaged' })                   // Review Focus 5
expect(decodeBill('TAB1:' + LZString.compressToBase64(JSON.stringify({ v: 2 })))).toEqual({ ok: false, reason: 'newerVersion' })
```

- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(codec): compressed bill payload, QR fit check, printed-vs-recalculated diff`.

---

### Task 11: App shell, settings hook and officer form

**Files:** Create `src/ui/App.tsx`, `src/ui/useHashRoute.ts`, `src/ui/useSettings.ts`, `src/ui/format.ts`, `src/ui/officer/*.tsx`, `src/ui/app.css`, `src/ui/officer/OfficerForm.test.tsx`; modify `src/main.tsx`

**Interfaces:**
- Produces: routes `#/officer` (default), `#/checker`, `#/register`, `#/settings`; `useSettings(): [Settings, (s: Settings) => void]` (localStorage key `ta.settings`); `OfficerForm({ claim, onChange, errors })`; draft kept in localStorage key `ta.draft` so a refresh does not lose work; a "Start new claim" button clears it after a confirm; "Open .tabill" loads a saved claim for editing.
- Inputs: level is a select 1–18; money inputs take rupees and store paise; date-times use `<input type="datetime-local">`; air rows show booking agent, boarding-pass tick and (Level ≤5) the "allowed in advance?" question and entitled train fare; a higher-than-entitled class shows the entitled-fare field and the screenshot note; road rows show vehicle kind, km and optional notified rate; taxi rows show km for Level 12–13. Train rows show a "Premium train (Shatabdi, Rajdhani, Duronto, Premium, Suvidha)?" tick and the Executive class option only when it is ticked. Road rows show "AC bus" as well as "bus", and a "places connected by rail?" tick that opens the entitled train fare field. Hotel rows say "Room charge (without GST)" and have a separate "GST paid" field. "Free meals and stay" is one tick with the help text "If only a meal or only the stay was free, claim that part by hand." Errors from `validateClaim` appear next to their field.
- Layout: one column below 640 px, larger tap targets, no sideways scroll.

- [ ] **Step 1: Write failing tests** (Testing Library): add a journey and see its fields; pick Level 5 + mode air → "allowed in advance" question appears; type arrival before departure → error text next to arrival; reload with a draft in localStorage → fields filled.
- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(ui): app shell, settings and officer form`.

---

### Task 12: Result view, printable bill and QR

**Files:** Create `src/ui/result/ResultView.tsx`, `WarningsList.tsx`, `Checklist.tsx`, `src/ui/print/PrintableBill.tsx`, `QrBlock.tsx`, `print.css`, `src/ui/result/ResultView.test.tsx`, `src/ui/print/PrintableBill.test.tsx`

**Interfaces:**
- Consumes: `calculateClaim`, `encodeBill`, `snapshotOf`, `qrFit`, `tabillFileName`.
- Produces: `ResultView({ claim, result })` — table: item, claimed, allowed, reason, rule label (`ruleLabel`); flags with both amounts and "Pending decision"; warnings; checklist; totals (exact, rounded, advance, net); "Provisional" banner when needed; buttons **Print** (`window.print()`) and **Download .tabill** (Blob + `a[download]`, always available, highlighted when the QR does not fit).
- Produces: `PrintableBill({ claim: Claim; result: ClaimResult; qrText: string | null; fileName: string })` — the ONLY component used for paper. Shows officer block, journeys, lines with reasons and rule labels, totals, warnings, checklist, signature spaces, claim ID, engine and rates version, a fixed footnote ("Earlier higher entitlements that the 2017 revision would lower continue under the earlier orders — OM para 4. This calculator does not apply that protection; checker to confirm if relevant."), and the QR (or "Claim too large for a QR code — submit file `<fileName>` with this bill").
- `print.css`: `@page { size: A4; margin: 12mm }`; under `@media print` hide everything except `.printable-bill`; avoid breaking table rows.

- [ ] **Step 1: Write failing tests:** for `test1Claim()` the result shows `Rs 5,118.75`, `Rs 5,119.00`, and a row whose reason contains "70%" and "Food slab"; `PrintableBill` with `qrText` renders an `img[alt="Claim QR code"]`; with `qrText = null` it shows the file name; it always shows the "OM para 4" footnote; Level 5 air claim shows both `Rs 6,000.00` and `Rs 2,500.00` and "Provisional".
- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(ui): result view and swappable printable bill with QR`.

---

### Task 13: Checker screen

**Files:** Create `src/ui/checker/CheckerScreen.tsx`, `QrScan.tsx`, `DiffTable.tsx`, `DecisionPanel.tsx`, `src/ui/checker/CheckerScreen.test.tsx`, `src/ui/sameResult.test.tsx`

**Interfaces:**
- Consumes: `decodeBill`, `calculateClaim`, `compareWithPrinted`, checker's `useSettings()`.
- Produces: `CheckerScreen()` with three ways in: **Scan with camera** (`QrScan` wraps `qr-scanner`, worker bundled locally; shows "Camera needs the page opened over https or on this computer" if not available), **Scan from photo** (`QrScanner.scanImage(file)`), **Open .tabill file**. Then shows `ResultView` of the recalculated claim, `DiffTable` ("No differences from the printed bill" or the list), `DecisionPanel` (one radio pair per flag; choice saved into `claim.decisions` and the result recalculated), and **Pass bill** (Task 14).
- `QrScan` is kept thin and is checked by hand; tests feed text directly through a `onText(text)` prop.

- [ ] **Step 1: Write failing tests**
  - Spec test 5 (`sameResult.test.tsx`): render the officer result for `test1Claim()` and for `level5AirClaim()`, read the allowed column and totals; encode the bill, load it into `CheckerScreen` through the file input (`userEvent.upload` with a `File` of the encoded text); the checker's allowed column and totals are identical, and "No differences from the printed bill" is shown.
  - A file whose printed total was changed shows a difference row with both amounts.
  - A damaged file shows "Could not read this bill".
  - Choosing "Restrict to train fare" on the Level 5 flag shows allowed `Rs 2,500.00` and removes "Provisional".
- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(ui): checker screen with scan, file load, diff and decisions`.

---

### Task 14: Register — pass bill, overlap warning, Excel export

**Files:** Create `src/register/register.ts`, `src/register/overlap.ts`, `src/register/excel.ts`, tests for each, `src/ui/register/RegisterScreen.tsx`, `src/ui/register/RegisterScreen.test.tsx`; modify `CheckerScreen.tsx` (Pass bill button)

**Interfaces:**
- Produces: `RegisterEntry = { claimId; passedAt: string; employeeId; officerName; designation; payLevel; tourStart: LocalDateTime; tourEnd: LocalDateTime; totalClaimed: Paise; totalAllowed: Paise; advance: Paise; netPayable: Paise; warningCount: number; decisions: Record<string, Decision>; claim: Claim }`
- `entryFrom(claim: Claim, result: ClaimResult, passedAt: string): RegisterEntry`
- `findRegisterOverlaps(entries: RegisterEntry[], candidate: RegisterEntry): RegisterEntry[]` — same `employeeId`, different `claimId`, tour times overlap (touching end-to-start is not overlap).
- `openRegister(dbName = 'ta-bill-register')` → `{ add(e): Promise<void>; list(): Promise<RegisterEntry[]>; get(id): Promise<RegisterEntry | undefined> }` (store `bills`, key `claimId`, index `employeeId`).
- `buildRegisterWorkbook(entries: RegisterEntry[]): WorkBook` — sheet "Register" (one row per bill: claim ID, passed on, employee ID, name, designation, level, tour from, tour to, claimed, allowed, advance, net, warnings; rupees as numbers with 2 decimals) and sheet "Lines" (claim ID, item, date, claimed, allowed, reason, rule). `downloadRegister(entries)` writes `TA-register-<date>.xlsx`.
- UI: **Pass bill** is blocked while validation errors exist; asks to confirm if flags are undecided; shows overlap warning listing the other bills and needs a second confirm; refuses a claim ID already in the register. `RegisterScreen` lists entries newest first with an **Export to Excel** button.

- [ ] **Step 1: Write failing tests:** overlap cases (same officer overlapping → found; different officer → not; end 20.01 10:00 vs start 20.01 10:00 → not); `openRegister('test-'+random)` add then list returns the entry; adding the same claim ID twice rejects; workbook read back with `XLSX.read(XLSX.write(wb, { type: 'array' }))` has the expected header row and `5119` in the allowed column for `test1Claim()`; UI: pass a bill, then pass an overlapping bill for the same employee → warning text names the first claim ID.
- [ ] **Steps 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(register): IndexedDB register, overlap warning, Excel export`.

---

### Task 15: Settings screen, privacy lock-down, phone and A4 checks

**Files:** Create `src/ui/settings/SettingsScreen.tsx` (+ test), `scripts/e2e-check.mjs`, `README.md`; modify `vite.config.ts` (CSP meta only in the production build), `package.json` scripts (`"check:e2e": "vite build && node scripts/e2e-check.mjs"`)

**Interfaces:**
- `SettingsScreen` — rounding on/off; X-class block with a visible **TO CONFIRM** badge: on/off, "apply 25% rise" tick, editable city list; a "GST allowed on top of the hotel ceiling" tick, also with the **TO CONFIRM** badge; "Reset to defaults". Shows `RATES_VERSION` and a read-only table of rates in force today (from `getDailyRates`), so the office can see what the app uses.
- CSP added at build: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`.
- `scripts/e2e-check.mjs` (uses the pre-installed `playwright`, starts `vite preview`):
  1. Records every request; fails if any goes to an origin other than the preview server, after filling `test1Claim`, viewing the result, opening checker, register and settings.
  2. At 360 × 740 on each screen: `scrollWidth <= 360`; saves screenshots to `artifacts/`.
  3. `page.pdf({ format: 'A4' })` of the test-1 bill → 1 or 2 pages, saved to `artifacts/bill-test1.pdf`; screenshot with print media emulated.

- [ ] **Step 1: Write failing tests:** settings screen shows "TO CONFIRM" and turning rounding off changes the officer total to `Rs 5,118.75`.
- [ ] **Steps 2–4:** FAIL → implement → PASS; then `npm test` (all green) and `npm run check:e2e` (no outside requests, no sideways scroll, PDF made). Look at the screenshots and PDF.
- [ ] **Step 5:** README: how to run, test, build; where rates live and how to add a new multiplier or 8th CPC schedule; which settings are TO CONFIRM; camera needs https or localhost.
- [ ] **Step 6: Commit** `feat: settings screen, CSP, phone and A4 checks, README`.

---

## Done means

- `npm test` passes, including `src/rules/acceptance.test.ts` (spec tests 1–4) and `src/ui/sameResult.test.tsx` (spec test 5).
- `npm run check:e2e` passes: no request leaves the page's own origin, no sideways scroll at 360 px, A4 PDF produced.
- A grep shows rate figures only in `src/rules/rates.ts`.
- Not built (by design): transfer, training, LTC, PFMS output, hosting, sea/steamer travel, allowance for journeys on foot, international travel.

## Additions after Stage 1 (office form and two rules)

Asked of the office and answered: flights count from the **reporting time** (not take-off); the "count from the
station" rule applies to **flights only**, not trains or buses; for local journeys **only food is halved**, following
the DoE letter of 12.09.2018; Part B of the form is **filled in** with the worked-out figures.

Decisions I made where neither the rules nor the office answer settles it:

1. Road legs before the first flight of a stay away (and after the last flight) are taken to be the ride to or from the
   airport and are not counted as time away. Cost if wrong: an officer who *drives to another city* to catch a flight
   loses the driving hours from the food slab; the checker can see it in the annexure.
2. The officer enters the arrival time to count (scheduled landing, or actual if more than 15 minutes late); the app
   does not keep both times. Cost if wrong: one more box per flight.
3. "Local journey" is one tick for the whole claim, with one distance. A bill that mixes a local journey and an
   out-station tour should be two claims. Within 8 km: no food, hotel or local taxi; own vehicle gets no mileage; a hired
   taxi or auto is paid its fare (SR 46 note 11(b)). Exactly 8 km counts as within 8 km ("beyond 8 km" is needed).
4. A reporting time more than 12 hours before take-off is refused as a typing mistake.
5. Items on the form the app cannot know are printed as dotted lines; item 8(c) shows the tour dates when free meals
   and stay were ticked, otherwise "Nil". The annexure (how each amount was worked out, warnings, documents) is printed
   after the form.
6. Rule sources for these are marked "note numbers TO CONFIRM": they were read from FR-SR Part II teaching notes and a
   reproduction of the DoE letter, not from the office's own copy.

## Department vehicle and optional Employee ID

Asked by the office: Employee ID is no longer required; a "Department vehicle" kind of road travel pays 0 for the journey.

7. Department vehicle: only the **journey's fare or mileage** is 0. Daily allowance (food) and hotel for the time away are
   unchanged, because the office said "TA for the journey". No ticket is asked for. It shows in item 6(iii) of the form.
8. With no Employee ID, the register and the overlap warning match an officer by **name** (ignoring case and spaces); an
   officer with an ID and one without never match, even with the same name. Cost if wrong: the same officer entered once
   with an ID and once without will not be warned about overlapping dates.

## Free meals and stay removed; local journey marked per leg

Asked by the office: remove the "free meals and stay" option (not relevant). This withdraws the brief's spec test 4
(food and hotel 0 with free meals and stay, taxi still paid). A bill made before, which still carries the old field, is
simply worked out as a normal claim (so the checker will show the food and hotel it used to leave out). Item 8 of the
printed form stays, as dotted lines for the officer to fill by hand.

The local journey is no longer one tick for the whole claim: each **road journey leg** carries "Local journey" and its
own distance from the office. Answered by the office: a calendar day with both a local trip and an outstation trip is paid
trip by trip (each by its own rule, added up, never more than one full day's food); the officer ticks each leg.

9. A stay away is local only if every leg in it is ticked; a local leg inside a longer stay is part of the tour (full
   rates for the whole stay). Cost if wrong: an officer who ticks the first leg of a long tour gets no half-rate on it.
10. Hotel nights are checked one by one: a night on a day the officer is away only on local trips gets no hotel; nights of
    the same stay on tour days are paid. Local taxi is refused only on a day that has local trips within 8 km and nothing else.
11. Two outstation trips on the same calendar day still have their hours added together (left as it was; the office
    judged it a rare case, as such trips are normally separate bills). Between separate bills, the register's
    "shares a day" note is what catches a second day's food for the same date.
12. Only road journeys can be local (a metro or suburban train inside the city should be entered as a bus or auto).

## Headquarters spelling, designation list, officer open-file button removed

Asked by the office: fix the headquarters spelling problem; remove "Open a .tabill file to edit" from the officer form
(the checker keeps its own file button, which large bills need); a designation drop-down that fills the pay level and
basic pay. Answered by the office: AAD is the old name of SIO, Level 8 or 9 (seniors 9); basic pay is picked from the
pay steps; the list is the office's 14 designations plus "Other".

13. Place names are compared ignoring case, spaces and punctuation. A look-alike of headquarters (one name holds the other
    as whole words, or one or two letters differ, names of 4+ letters) is warned about only at the start or end of the
    claim, or before a stop of 6 hours or more: a short stop at "Kochi Airport" is not warned about. Cost if wrong: a
    look-alike followed by a stop under 6 hours is not pointed out.
14. Executive Assistant is filled as Level 6 and Head Havaldar as Level 2: the office did not correct them when asked,
    but did not confirm them either, so they are marked TO CONFIRM.
15. Pay steps come from the 3% rule between each level's first and last step (checked against all 18 levels). The 7th
    CPC matrix only: when the 8th CPC matrix is notified, `PAY_MATRIX` must be replaced. Level 13A is not offered.
16. Picking a designation keeps the basic pay if it is a step of the new level, otherwise moves to the first step. A
    saved claim whose basic pay is not a step keeps it, shown as "(not a pay step of Level N)".

Ruling 14 settled: the office confirmed Executive Assistant at Level 6 and Head Havaldar at Level 2; the TO CONFIRM marks are removed.

## Printout tidied: no browser header/footer, no QR code, no warnings; summary in the annexure

Asked by the office (from a printed bill): only the page number in the header/footer area; remove the QR code and its
message from Part B (the office chose to remove the code too, not only the message); a summary by head; no warnings on
paper.

17. Browser headers and footers cannot be switched off from a page, but Chrome prints them only where the page margin has
    room. The page has no top or bottom margin; the bill repeats its own 12 mm white space on every page
    (`box-decoration-break: clone`), and the page number is a CSS page-margin box in the right margin (Chrome 131+;
    older or other browsers show no number, and the officer can still untick "Headers and footers"). The form's own
    "-2-", "-3-", "-4-" labels are dropped, as every page now has its number.
18. Without a QR code, the accounts section gets the bill as the `.tabill` file. The Checker keeps camera and photo
    scanning for bills printed earlier. The "QR code size" setting is removed from the Settings screen (the value is
    kept in saved settings, unused).
19. The summary is printed at the start of the annexure only, not on the screen, where the same totals are already shown.
    Road lists each kind once, with km for kinds paid by the km. The annexure no longer prints the calculation and rates
    versions; the claim ID stays.

20. "Download PDF" (asked by the office, who chose this over a PDF made inside the app): it opens the print window with
    the page titled "TA Bill - <officer> - <first day>", so "Save as PDF" names the file; the title is put back after.
    A web page cannot pick the "Save as PDF" printer itself, so the officer chooses it once.

## Start new claim erases everything; browser header and footer re-checked

Asked by the office: "Start new claim" must erase the previous data. It used to keep the officer's name, designation, pay
and headquarters (an earlier ruling of mine); it now clears all of them, the confirm message says so, and the form is
keyed on the claim ID so no typed text survives inside a box (for example the "Other" designation box).

21. Browser header and footer: reproduced in Chrome's own print engine (default print settings). The old 12 mm margins
    printed date, title and web address; the current page setup (no top or bottom margin, own page number in the right
    margin) prints none, on the real bill too. A guard test pins the page rule. A tab left open before the change keeps
    the old page, which is the most likely reason it was still seen. A tip on the result screen covers other browsers
    and print windows set to custom margins.

## PFMS entry sheet (option 1)

Asked by the office: cut the double entry into PFMS. Direct posting is not possible (login, signature, no public API),
so the app gives a copy-and-paste sheet. Chosen by the office from three options; the browser helper and an official
CGA link were left for later.

22. Field names and order follow a 2026 guide and a Ministry circular (the PFMS screens are behind a login): claimant
    details, claim details, journey details, date of absence, daily allowance, five PDF slots. They may differ a little.
23. The sheet shows what the calculator *allows*, with what was paid beside it when different, so the officer claims the
    admissible amount. Hotel days are nights stayed; the daily rate is the allowed room charge per night, excluding GST.
24. PFMS's rail classes are 2S, Sleeper, AC-III, AC-II, AC-I: First Class, Chair Car and Executive Chair are not on that
    list, so they are flagged ("ask your accounts section") instead of guessed. Own car and taxi are "Others" with the
    kind written out; class "AC or Non-AC, as used".
25. PFMS asks for a distance on every journey: the existing km field is now asked on every journey (as "Distance (km)"
    where it is not the own-vehicle "Km run"). It does not change any amount; Part B's road-mileage column still shows
    km only for journeys paid by the km.
26. The claim reference number is typed on the sheet only to build PDF file names; it is not saved.
27. The dates and times are shown dd/mm/yyyy and 24-hour; if PFMS's date boxes are pickers that cannot take pasted text,
    the Copy button still helps with every other box.

## PFMS entry sheet rebuilt on the real form; Copy buttons removed

Asked by the office, with a saved copy of the PFMS page "RPR-14 TA - Tour" (a PDMaker login): follow that form, and remove
the Copy buttons (Ctrl+C and Ctrl+V are enough). Values are now plain text with `user-select: all`, so one click selects
one value.

28. The sheet follows the real form: Claimant Details (Vendor/Employee Name, Employee Code, Designation, Pay, Pay Level,
    Place of Posting; the rest is chosen or typed in PFMS), Claim Details (Reference No., Head Quarters, Places to be
    Visited, Advance Drawn), Journey Details, Date Of Absence, Daily Allowance On Tour, the seven-box document checklist
    (with which to tick), the seven Certifications (listed only: they are the officer's own declarations), the five
    document rows (description and file name) and "Total amount claimed less advance taken".
29. "Places to be Visited" is every place reached other than headquarters, each once. "Pay" is basic pay (whole rupees
    when there are no paise). The two absence questions are shown as No, PFMS's own starting answer, with a note to change
    them if they apply; the app does not ask them.
30. The saved page hides the rows that appear when a Yes/No answer is Yes. The journey, hotel, camp-station and food rows
    still follow the published guide (departure and arrival date and time, places, distance, mode, class, amount; hotel
    dates, days, name, rate; taxi by day; food by day). To be matched exactly when the office sends screenshots with each
    answer set to Yes.
31. Tick guidance for the document checklist: Ticket unless every journey is in a department vehicle; Hotel Voucher with a
    hotel stay; Boarding pass with a flight; camp station with local taxi; the tour programme always; the higher-class
    approval when a journey is above the entitled class or a Level 5 flight; self-certification with an own vehicle.
