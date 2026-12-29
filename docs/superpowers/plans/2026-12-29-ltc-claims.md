# LTC Claims (and the shared LTC / Medical tabs) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an **LTC** tab to the TA Bill Calculator, with its own form, worked-out bill, printout, checker, register and
Excel export, and lay the shared groundwork (tabs, file format, register storage) that the **Medical** tab
(plan `2026-12-29-medical-claims.md`) builds on, without changing how TA bills work.

**Architecture:** Each kind of claim is a separate "section" of the app: **TA bill** (today's screens, untouched),
**LTC** and **Medical**. A section has its own claim type, rules folder, rates file, file format (`LTC1:` / `MED1:`),
saved draft, IndexedDB register and screens. A small shared layer (`src/rules/kinds/`, `src/codec/kindCodec.ts`,
`src/register/kindStore.ts`, `src/ui/kinds/`) holds what LTC and Medical have in common. TA code is only touched where
the tabs are added (App shell) and where the TA checker meets an LTC/Medical file (a clearer message).

**Tech Stack:** React 19, TypeScript, Vite 8, Vitest 5 (jsdom, Testing Library, user-event, fake-indexeddb), lz-string,
idb, SheetJS (lazy), Playwright e2e (`scripts/e2e-check.mjs`).

**Spec:** `docs/superpowers/plans/2026-12-29-ltc-and-medical-scoping.md` (Part 1 LTC, Part 3 software changes),
plus the user's instruction of 29.12.2026: *"since these are separate from the original TA claims … they stayed on
separate tabs and it did not really disturb the TA claim procedure."*

**Branch:** `ltc-and-medical` (made from `main`). Nothing is merged to `main` (which is what the live site deploys)
until the user says so.

## Global Constraints

- No login, no backend, no database. Nothing leaves the browser. No analytics, no third-party calls at runtime.
- Rules stay **pure functions** under `src/rules` (LTC: `src/rules/ltc/`). The engine never reads the clock; screens pass dates in.
- Money is whole **paise** (integers). Lines keep paise; only the final total is rounded (to the nearest rupee, always, for LTC and Medical — see ruling R4).
- **Every LTC figure, limit, class table, block rule and date lives in `src/rules/ltc/ltcRates.ts`** with its source and effective date. Values marked `toConfirm: true` print a "TO CONFIRM" badge on screen.
- **TA must not change:** every existing test keeps passing unchanged, except the App-shell tests named in Task 4. Existing TA addresses (`#/officer`, `#/result`, `#/pfms`, `#/checker`, `#/register`, `#/settings`, `#/join/…`), TA files (`TAB1:` / `.tabill`), the TA draft (`ta.draft`) and the TA register (`ta-bill-register`) keep working as today.
- Works on a 360 px phone and prints on A4.
- Plain, simple wording on screen (the user's preference). Test-first for every task (superpowers:test-driven-development).
- Commit messages end with the session's Co-Authored-By / Claude-Session lines.

## Rulings in this plan (for the user to see)

- **R1 Separate storage.** LTC and Medical each get their own draft key (`ltc.draft`, `med.draft`) and own IndexedDB database (`ltc-register`, `med-register`). The TA register database is not upgraded or touched.
- **R2 Separate file formats.** `LTC1:` text in `.ltcbill` files and `MED1:` in `.medbill` files, each with its own append-only key table. The TA codec already refuses `kind: 'ltc'` as "newer version"; the TA checker gets a clearer message ("This is an LTC bill: open it in the LTC tab").
- **R3 No QR codes** for LTC or Medical bills: the `.ltcbill` / `.medbill` file goes to the accounts section. (Medical holds health details; LTC follows the same pattern to keep one way of working.)
- **R4 Rounding.** LTC and Medical always round the final total to the nearest rupee (no setting). The TA rounding setting stays TA-only.
- **R5 Rates files.** The old rule "rates live only in `src/rules/rates.ts`" becomes "each kind keeps all its figures in one rates file": `src/rules/ltc/ltcRates.ts` (and, in the medical plan, `src/rules/medical/medRates.ts` + the CGHS rate-list data). If `ratesOnlyHere.test.ts` trips on a new rates file, add that file to its `ALLOWED` list (the only TA test edit allowed besides Task 4).
- **R6 Block history.** The app cannot see the service book. The officer declares which LTCs were already used in the block and how many leave-encashment days were used in the career; the printout carries the declaration for the office to check. The LTC register also warns about bills it has itself passed.
- **R7 Office form.** Until the office's own LTC claim form is supplied, the printout follows the standard GoI "Claim for Leave Travel Concession" layout, built from a data model (`ltcForm.ts`) so the layout can be swapped without touching the rules.
- **R8 PFMS sheet** for LTC is a gated task (Task 17): it is built only once the user sends a saved copy of the PFMS LTC claim page.

## Before Task 5 (rule confirmation gate)

The figures below come from secondary sources (see the scoping doc). Before Task 5, ask the user for the official
DoPT orders. Where the user confirms a value, set `toConfirm: false`; where a value differs, use the user's value and
note it in the commit. **If the user has not answered, build with the values below, all marked `toConfirm: true`.**

## Review Focus

1. **A TA user after the change**: opening `#/officer`, a saved TA draft, a `.tabill` file or a team link must behave exactly as before; switching to LTC and back must not lose a bill being checked in the TA checker.
2. **Family member on several tickets with one ineligible member**: the restricted share must be that member's share of each ticket, never the whole ticket, and never a negative or fractional-paise total drift (sum of lines = total).
3. **Level 6–8 officer flying on LTC outside the special sectors**: paid only the entitled train fare, with the reason saying so; if the train fare box is empty the form says what to enter instead of working out Rs 0.
4. **Dates at block edges**: a journey on 31.12.2029 vs 01.01.2030, a carried-over LTC in 2030 counted against 2026–2029, and the special-dispensation end date 25.09.2028 vs 26.09.2028.
5. **Opening an `.ltcbill` in the wrong place**: in the TA checker, in the Medical checker, or a damaged / newer-version file — each gives a clear sentence, never a crash.

Each line has its test in the owning task (Tasks 4, 7, 7, 5/8, 4/14).

---

### Task 1: Shared "kind" result types and totals

**Files:**
- Create: `src/rules/kinds/common.ts`
- Test: `src/rules/kinds/common.test.ts`

**Interfaces:**
- Consumes: `Paise`, `roundToRupee` (`src/rules/money.ts`), `LocalDate` (`src/rules/datetime.ts`), `Decision`, `ValidationError`, `ChecklistItem` (types from `src/rules/types.ts`, imported type-only).
- Produces:
  ```ts
  export interface KindLine { id: string; group: string; date?: LocalDate; label: string; claimed: Paise; allowed: Paise; reason: string; rule: string; flagId?: string }
  export interface KindFlag { id: string; lineIds: string[] | '*'; rule: string; question: string;
    options: { choice: Decision; label: string; amount: Paise }[]; provisional: Decision; decided?: Decision;
    /** Amount allowed for each affected line when the answer is 'restrict' (missing id = 0). */
    restricted: Record<string, Paise> }
  export interface KindWarning { code: string; severity: 'info' | 'warning' | 'decision'; message: string }
  export interface KindResult { errors: ValidationError[]; lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[]; checklist: ChecklistItem[];
    totalClaimed: Paise; totalAllowedExact: Paise; totalAllowed: Paise; advance: Paise; netPayable: Paise; provisional: boolean; engineVersion: string; ratesVersion: string }
  export function finishResult(input: { lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[]; checklist: ChecklistItem[]; advance: Paise;
    decisions: Record<string, Decision>; engineVersion: string; ratesVersion: string }): KindResult
  export function emptyResult(errors: ValidationError[], engineVersion: string, ratesVersion: string): KindResult
  ```
  `finishResult`: for each flag, `decided = decisions[flag.id]`; the answer in force is `decided ?? provisional`; when it
  is `'restrict'`, each affected line's `allowed` becomes `restricted[lineId] ?? 0` (`'*'` = every line). Then totals:
  `totalAllowedExact` = sum of `allowed`, `totalAllowed = roundToRupee(exact)`, `netPayable = totalAllowed - advance`
  (a refund is rounded on its size, as in TA: `net < 0 ? -roundToRupee(-net) : roundToRupee(net)` — compute from exact),
  `provisional` = some flag has no decision.

- [ ] **Step 1: Write the failing tests** in `common.test.ts`:
  - `finishResult sums lines and rounds only the total`: lines allowed 100050 and 20000 → `totalAllowedExact` 120050, `totalAllowed` 120100, advance 50000 → `netPayable` 70100.
  - `a restricted flag lowers only its lines to the restricted amounts`: flag `{lineIds: ['a'], restricted: {a: 3000}, provisional: 'allow'}` with decisions `{f: 'restrict'}` → line a allowed 3000, line b unchanged, `provisional` false.
  - `an undecided flag counts its provisional answer and marks the result provisional`.
  - `a whole-claim flag ('*') restricts every line to 0 when restricted is empty`.
  - `a refund (advance above the total) is rounded on its size`: exact 100040, advance 200000 → net −99900.
- [ ] **Step 2: Run** `npx vitest run src/rules/kinds` — Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `finishResult` and `emptyResult` in `src/rules/kinds/common.ts`.
- [ ] **Step 4: Run** `npx vitest run src/rules/kinds` — Expected: PASS. Then `npm test` — Expected: all existing tests pass.
- [ ] **Step 5: Commit** `feat(kinds): shared result, flag and totals for LTC and medical claims`.

### Task 2: Kind file codec (LTC1: / MED1:) and shape helpers

**Files:**
- Create: `src/codec/shape.ts` (a copy of the predicate helpers in `codec.ts`: `Pred, isObj, str, num, bool, level, opt, arr, rec, oneOf, obj, whole, money`, plus `localDate` and `localDateTime` predicates using `isLocalDate` / `isLocalDateTime`). `codec.ts` is **not** changed (R2: TA untouched).
- Create: `src/codec/kindCodec.ts`
- Test: `src/codec/kindCodec.test.ts`

**Interfaces:**
- Consumes: `KindResult` (Task 1), lz-string.
- Produces:
  ```ts
  export type KindName = 'tour' | 'ltc' | 'medical'
  export const KIND_PREFIX: Record<KindName, string> = { tour: 'TAB', ltc: 'LTC', medical: 'MED' }
  /** Which kind of bill this text is (by its prefix, any version), or null. */
  export function kindOfText(text: string): KindName | null
  export interface KindPrinted { engineVersion: string; ratesVersion: string; totalAllowed: Paise; lines: { id: string; allowed: Paise }[] }
  export interface KindPayload<C> { v: 1; claim: C; printed: KindPrinted }
  export type KindDecode<C> = { ok: true; payload: KindPayload<C> & { strippedDecisions: number } } | { ok: false; reason: 'notABill' | 'otherKind' | 'damaged' | 'newerVersion'; otherKind?: KindName }
  export interface KindCodec<C> { encode(p: KindPayload<C>): string; decode(text: string): KindDecode<C> }
  export function makeKindCodec<C extends { decisions: Record<string, unknown>; schemaVersion: number }>(opts: {
    kind: Exclude<KindName, 'tour'>; version: 1; keys: readonly string[]; claimShape: (v: unknown) => boolean;
    schemaVersion: number; migrate?: (raw: unknown) => unknown }): KindCodec<C>
  export function printedOf(r: KindResult): KindPrinted
  export interface KindComparison { same: boolean; lineDiffs: { id: string; label: string; printed: Paise | null; recalculated: Paise | null }[];
    totalDiff: { printed: Paise; recalculated: Paise } | null; versionNotes: string[] }
  export function compareKind(printed: KindPrinted, fresh: KindResult): KindComparison
  export function kindFailureMessage(reason: 'notABill' | 'otherKind' | 'damaged' | 'newerVersion', want: KindName, other?: KindName): string
  ```
  Wire text: `<PREFIX><version>:` + `compressToBase64(JSON.stringify(rename(payload)))`, keys renamed `'~' + index.toString(36)` from the
  kind's own append-only `keys` list; `decisions` values are never renamed. Decode: another kind's prefix → `otherKind`;
  own prefix with a higher number, payload `v > 1` or `schemaVersion` above the codec's → `newerVersion`; bad
  base64/JSON/shape → `damaged`; decisions are stripped and counted (as TA does). Kind names on screen, with their
  article: `tour` → "a TA bill", `ltc` → "an LTC bill", `medical` → "a medical bill"; tabs: "TA bill", "LTC", "Medical". Messages:
  - otherKind: `This is {other}, not {want}. Open it in the {other's tab} tab.` (e.g. `This is an LTC bill, not a TA bill. Open it in the LTC tab.`)
  - notABill: `This is not {want} file.` (e.g. `This is not an LTC bill file.`)
  - damaged: `Could not read this bill. The file looks damaged.`
  - newerVersion: `This bill was made with a newer version of the calculator. Please open the latest version.`

- [ ] **Step 1: Write the failing tests:** round trip of a small test claim (`{schemaVersion: 1, kind: 'ltc', claimId: 'L-1', decisions: {f1: 'allow'}, x: 'y'}` with keys `['v','claim','printed','schemaVersion','kind','claimId','decisions','x']`) → decoded equal except `decisions: {}` and `strippedDecisions: 1`; `kindOfText('TAB1:abc') === 'tour'`, `'MED7:x' → 'medical'`, `'hello' → null`; an `LTC1:` text given to a medical codec → `{ok:false, reason:'otherKind', otherKind:'ltc'}`; `LTC2:` → `newerVersion`; `LTC1:%%%` → `damaged`; a claim with `schemaVersion: 2` → `newerVersion`; `compareKind` reports a changed line, a missing line, the total, and a different rates version in `versionNotes`; each `kindFailureMessage` text exactly as above.
- [ ] **Step 2: Run** `npx vitest run src/codec/kindCodec.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** `shape.ts` and `kindCodec.ts`.
- [ ] **Step 4: Run** the file, then `npm test` — Expected: PASS, all TA tests unchanged.
- [ ] **Step 5: Commit** `feat(codec): file format for LTC and medical bills`.

### Task 3: Kind register storage

**Files:**
- Create: `src/register/kindStore.ts`
- Test: `src/register/kindStore.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface KindEntryBase { claimId: string; passedAt: LocalDateTime }
  export interface KindStore<E extends KindEntryBase> { add(e: E): Promise<void>; list(): Promise<E[]>; get(id: string): Promise<E | undefined>; close(): void }
  export function openKindStore<E extends KindEntryBase>(dbName: string, upgrade?: (e: E) => E): KindStore<E>
  ```
  Same behaviour as `openRegister` (`src/register/register.ts`, which is not changed): object store `bills`, key `claimId`,
  newest first (ties by claimId), duplicate add throws `Error('Claim {id} is already in the register')`.

- [ ] **Step 1: Failing tests** (with `fake-indexeddb/auto` as the existing register tests use): add/list order, get, duplicate error text, two stores with different `dbName`s do not see each other's entries, and the TA database name `ta-bill-register` is never opened by `openKindStore('ltc-register')` (list `indexedDB.databases()` after use: contains `ltc-register`, not `ta-bill-register`).
- [ ] **Step 2: Run** — Expected: FAIL. **Step 3: Implement.** **Step 4: Run** — Expected: PASS; `npm test` green.
- [ ] **Step 5: Commit** `feat(register): separate storage for LTC and medical registers`.

### Task 4: Tabs — TA bill | LTC | Medical

**Files:**
- Create: `src/ui/useSection.ts`, `src/ui/TaSection.tsx` (today's `App` body moved as is), `src/ui/ltc/LtcSection.tsx`, `src/ui/medical/MedSection.tsx` (placeholder: heading "Medical claim" and the sentence "Medical claims are being built. Use the TA bill or LTC tab for now.")
- Modify: `src/ui/App.tsx` (renders the tab bar and the three sections), `src/ui/checker/CheckerScreen.tsx` (other-kind message), `src/ui/app.css` (tab bar)
- Test: `src/ui/App.test.tsx` (existing tests must pass unchanged; new tests added in a new `describe('claim type tabs')`), `src/ui/checker/CheckerScreen.test.tsx` (one new test)

**Interfaces:**
- Consumes: `useHashRoute`, `Route` (unchanged), `kindOfText`, `kindFailureMessage` (Task 2).
- Produces:
  ```ts
  export type Section = 'ta' | 'ltc' | 'med'
  export type KindRoute = 'form' | 'result' | 'checker' | 'register'
  /** '#/ltc' and '#/ltc/form' → ['ltc','form']; '#/med/checker' → ['med','checker']; anything else → ['ta', null] (TA reads its own route). */
  export function sectionOf(hash: string): [Section, KindRoute | null]
  export function useSection(): [Section, KindRoute | null, (s: Section, r?: KindRoute) => void]
  ```
  Addresses: `#/ltc`, `#/ltc/result`, `#/ltc/checker`, `#/ltc/register`; `#/med`, `#/med/result`, `#/med/checker`, `#/med/register`.
  Moving to a section with no route goes to its form. The TA tab goes to `#/officer`.
  Layout: `<header>` has the title "TA Bill Calculator" (unchanged) and a tab bar `<nav aria-label="Claim type">` with
  links "TA bill", "LTC", "Medical" (`aria-current="page"` on the active one); below it each section shows its own
  screen menu (TA: the existing `<nav aria-label="Screens">` with its five links unchanged; LTC/Medical: "Form",
  "Checker", "Register" in a `<nav aria-label="LTC screens">` / `"Medical screens"`).
  **`TaSection` stays mounted** (wrapped in `<div hidden={section !== 'ta'}>`) so a TA bill in the TA checker survives
  a visit to the LTC tab. The TA team link (`#/join/…`) is still handled by TA (it switches to the TA tab).
  TA checker: before `decodeBill`, if `kindOfText(text)` is `'ltc'` or `'medical'`, show
  `kindFailureMessage('otherKind', 'tour', kind)` and stop.

- [ ] **Step 1: Failing tests** (App.test.tsx, new describe):
  - `shows three claim type tabs, TA bill first and active`.
  - `#/ltc opens the LTC tab and #/officer still opens the TA form` (check headings).
  - `#/med/register opens the Medical tab` (placeholder text).
  - `a TA bill loaded in the TA checker is still there after a visit to the LTC tab` (load a `.tabill` from a fixture as the existing test at line ~222 does, click "LTC", click "TA bill", the bill is still shown).
  - `the TA team link still works and lands on the TA tab`.
  - CheckerScreen: `an LTC bill opened in the TA checker says to open it in the LTC tab` — text exactly `This is an LTC bill, not a TA bill. Open it in the LTC tab.`
- [ ] **Step 2: Run** `npx vitest run src/ui` — Expected: new tests FAIL, old ones PASS.
- [ ] **Step 3: Implement** `sectionOf`/`useSection`, move the App body to `TaSection` (props: none; it owns `useHashRoute`, `useDraft`, `useSettings`, register, team link exactly as today), make `App` the tab shell, add the checker check, add tab CSS (tabs wrap on a 360 px phone; hidden when printing like `.app-header`).
- [ ] **Step 4: Run** `npm test` — Expected: every old test passes unchanged; new tests pass. Run `npm run build` — Expected: no type errors.
- [ ] **Step 5: Commit** `feat(ui): TA bill, LTC and Medical tabs; TA screens unchanged`.

### Task 5: LTC claim type, rates and the block calendar

**Files:**
- Create: `src/rules/ltc/types.ts`, `src/rules/ltc/ltcRates.ts`, `src/rules/ltc/block.ts`, `src/rules/ltc/index.ts`
- Test: `src/rules/ltc/ltcRates.test.ts`, `src/rules/ltc/block.test.ts`

**Interfaces:**
- Consumes: `Officer`, `Decision`, `TrainClass`, `AirClass` from `src/rules` (type-only); `TRAIN_CLASS_ORDER` (read-only use).
- Produces (types.ts):
  ```ts
  export const LTC_SCHEMA_VERSION = 1
  export type LtcType = 'homeTown' | 'allIndia' | 'specialRegion'
  export type Relation = 'self' | 'spouse' | 'son' | 'daughter' | 'father' | 'mother' | 'stepFather' | 'stepMother' | 'sister' | 'brother'
  export interface FamilyMember { id: string; relation: Relation; name: string; age: number; /** parents, sisters, brothers: income within the limit and living with the officer (declared) */ dependent: boolean }
  export type LtcMode = 'air' | 'train' | 'road'
  export type LtcRoadKind = 'bus' | 'acBus' | 'ownCar' | 'taxi'
  export type BookingChannel = 'airline' | 'Balmer Lawrie' | 'Ashok Travels' | 'IRCTC' | 'other'
  export interface LtcJourney { id: string; from: string; to: string; mode: LtcMode; travelClass: AirClass | TrainClass | LtcRoadKind | '';
    premiumTrain: boolean; departure: LocalDateTime; memberIds: string[]; fare: Paise; ticketNo: string; bookingChannel: BookingChannel;
    /** fare of the entitled class for the same people and journey: needed when travelling above it, by air when not entitled, or by own car/taxi */ entitledClassFare?: Paise;
    /** a flight on a special-dispensation sector (North East, J&K, Ladakh, Andaman & Nicobar) */ specialSector: boolean }
  export interface LtcClaim { schemaVersion: 1; kind: 'ltc'; claimId: string; createdOn: LocalDate; submittedOn: LocalDate; officer: Officer;
    homeTown: string; joinedOn: LocalDate | ''; ltcType: LtcType; destination: string; carriedOver: boolean;
    leave: { from: LocalDate | ''; to: LocalDate | ''; kind: string };
    members: FamilyMember[]; journeys: LtcJourney[];
    encash: boolean; earlier: { homeTown: number; allIndia: number; homeTownThisHalf: boolean; encashedDays: number };
    spouseGovtServant: boolean; advance: Paise; advanceDrawnOn: LocalDate | ''; decisions: Record<string, Decision> }
  ```
- Produces (ltcRates.ts) — every value with `source` and `toConfirm`:
  - `LTC_RATES_VERSION = 'ltc-rates-2026-12-29'`
  - `LTC_ENTITLEMENT` (from `2017-07-01`, DoPT OM 31011/4/2016-Estt.A-IV dt 19.09.2017 and clarification 18.01.2018): bands
    `14–18: air 'business', train '1AC', premium 'EC'`; `12–13: air 'economy', train '1AC', premium 'EC'`;
    `9–11: air 'economy', train '2AC', premium '2AC'`; `6–8: air null, train '2AC', premium '2AC'`;
    `1–5: air null, train 'FC', premium 'CC'` (toConfirm for 1–5). Function `ltcEntitlement(level, date)` same shape as TA `getEntitlement`.
  - `LTC_BLOCKS = { firstBlockStart: 2014, years: 4, source: 'CCS (LTC) Rules 1988, rule 10; DoPT FAQ 01.07.2025', toConfirm: true }`
  - `LTC_ALLOWANCE = { normal: { homeTown: 2, allIndia: 1, total: 2, oneHomeTownPerHalf: true }, freshRecruit: { years: 8, homeTown: 3, allIndia: 1, total: 4, oneHomeTownPerHalf: false }, toConfirm: true }`
  - `SPECIAL_DISPENSATION = { until: '2028-09-25', regions: 'North East, Jammu & Kashmir, Ladakh, Andaman & Nicobar Islands', sectors: ['Kolkata/Guwahati/Bagdogra – North East', 'Delhi/Amritsar – J&K and Ladakh', 'Kolkata/Chennai/Visakhapatnam – Port Blair'], source: 'DoPT F.No. 31011/15/2022-Estt.A-IV (Sep 2026)', toConfirm: true }`
  - `ENCASHMENT = { daysPerLtc: 10, careerMax: 60, divisor: 30, source: 'CCS (Leave) Rules rule 38-A', toConfirm: false }`
  - `DA_RATES: { from: LocalDate; pct: number }[]` (7th CPC, from 2016-01-01): 0, 2016-07-01 2, 2017-01-01 4, 2017-07-01 5, 2018-01-01 7, 2018-07-01 9, 2019-01-01 12, 2019-07-01 17, 2021-07-01 31, 2022-01-01 34, 2022-07-01 38, 2023-01-01 42, 2023-07-01 46, 2024-01-01 50, 2024-07-01 53, 2025-01-01 55, 2025-07-01 58 (toConfirm: true; the user adds later rows). `daOn(date): { pct: number; from: LocalDate; stale: boolean }` — `stale` when `date` is more than 6 months after the last row.
  - `FAMILY = { incomeLimitBase: 900000 /* Rs 9,000 a month, plus DA */, childrenMax: 2, childrenExemptBornBefore: '1998-10-20', minorBrotherAge: 18, toConfirm: true }`
  - `TIME_LIMITS = { claimDaysWithAdvance: 30, claimDaysWithoutAdvance: 90, advanceStartDays: 30, advanceShare: 0.9, toConfirm: true }`
  - `AIR_CHANNELS: BookingChannel[] = ['airline', 'Balmer Lawrie', 'Ashok Travels', 'IRCTC']` (toConfirm: true)
- Produces (block.ts):
  ```ts
  export interface Block { start: number; end: number; half: 1 | 2 }
  /** 2026-03-01 → {start:2026, end:2029, half:1}; 2028-01-01 → half 2; 2030-01-01 → {2030, 2033, 1}. Throws RangeError before 2014. */
  export function blockOf(date: LocalDate): Block
  export function blockLabel(b: Block): string   // '2026–2029'
  ```

- [ ] **Step 1: Failing tests:** `blockOf('2029-12-31')` → 2026–2029 half 2; `blockOf('2030-01-01')` → 2030–2033 half 1; `blockOf('2013-12-31')` throws; `ltcEntitlement(7, '2026-05-01').airMax === null` and `.trainMax === '2AC'`; level 9 → `'economy'`; level 14 → `'business'`; `daOn('2025-08-01').pct === 58`; `daOn('2026-03-01').stale === true`; `daOn('2025-12-31').stale === false`.
- [ ] **Step 2: Run** `npx vitest run src/rules/ltc` — Expected: FAIL.
- [ ] **Step 3: Implement** the three files and `index.ts` (re-exports).
- [ ] **Step 4: Run** — Expected: PASS; `npm test` green (if `ratesOnlyHere` trips, apply R5).
- [ ] **Step 5: Commit** `feat(ltc): claim type, LTC rates and the four-year block calendar`.

### Task 6: LTC validation

**Files:** Create `src/rules/ltc/validate.ts`; Test `src/rules/ltc/validate.test.ts`; Create `src/rules/ltc/fixtures.ts` (test claims: `ltcHomeTownClaim()` — Level 7, basic Rs 56,900 (5690000), HQ Kochi, home town Madurai, self + spouse + son (age 9), train Kochi→Madurai 2026-05-02T20:00 3 members 2AC fare 330000 and back 2026-05-10T21:00 fare 330000, encash 10 days, advance 0, leave 2026-05-02 to 2026-05-11 EL, submitted 2026-05-20).

**Interfaces:**
- Produces: `export function validateLtc(c: LtcClaim): ValidationError[]` (fields are paths like `journeys.0.fare`, as TA does).

Errors (exact messages):
- officer name, designation, pay level 1–18, basic pay > 0, headquarters: same messages as TA's `validateClaim` for these fields (copy the wording).
- `homeTown` empty when `ltcType` is `homeTown` or `specialRegion`: "Enter your declared home town".
- `destination` empty when `ltcType` is `allIndia` or `specialRegion`: "Enter the place visited".
- `leave.from` / `leave.to` not dates, or `from > to`: "Enter the leave dates (from and to)".
- no members: "Add who travelled"; member age not 0–120: "Enter the age"; more than one `self` or `spouse`: "Self can be added once" / "Spouse can be added once".
- no journeys: "Add the journeys"; journey from/to empty: "Enter where the journey started" / "Enter where it ended"; departure not a date-time: "Enter the date and time of departure"; no members ticked: "Tick who travelled on this ticket"; travelClass `''`: "Choose the class"; fare not > 0: "Enter the fare paid"; `memberIds` that are not in `members`: "Someone on this ticket is not in the family list".
- `entitledClassFare` missing (or 0) when **needed** (see Task 7 `needsEntitledFare`): "Enter the fare of your entitled class for the same journey".
- `encash` with `earlier.encashedDays` not 0–60: "Enter leave encashed earlier (0 to 60 days)".
- `earlier.homeTown` / `allIndia` not whole numbers 0–4: "Enter how many LTCs you already used in this block".
- `advance > 0` and `advanceDrawnOn` not a date: "Enter the date the advance was drawn".

- [ ] **Steps 1–5:** failing tests (one per message above, starting from the fixture and breaking one field; the fixture itself gives `[]`), run (FAIL), implement, run (PASS), commit `feat(ltc): check the LTC claim before working it out`.

### Task 7: LTC fares

**Files:** Create `src/rules/ltc/fares.ts`; Test `src/rules/ltc/fares.test.ts`

**Interfaces:**
- Consumes: `ltcEntitlement`, `TRAIN_CLASS_ORDER`, `AIR_CLASS_ORDER` (from `src/rules/rates.ts`), `SPECIAL_DISPENSATION`, `KindLine`, `KindFlag`, `KindWarning`.
- Produces:
  ```ts
  export function needsEntitledFare(j: LtcJourney, level: number, ltcType: LtcType): boolean
  export function ltcFareLines(c: LtcClaim): { lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[] }
  ```
  One line per journey: `id: 'fare:' + j.id`, `group: 'fare'`, `date`: departure date, `label: '{from} to {to}, {mode} ({class name}), {n} person(s)'`.
  `rule` strings: `'LTC fare within entitled class — CCS (LTC) Rules 1988; DoPT OM dt 19.09.2017'` etc. (define a `LTC_RULES` record in `src/rules/ltc/rules.ts` with id → label; codes below are its keys).
  Allowed amount, in this order:
  1. **Air, officer entitled** (airMax not null): business by a level entitled only to economy → `min(fare, entitledClassFare)`, code `LTC_ABOVE_CLASS`; else full fare, code `LTC_FARE`. Booking channel not in `AIR_CHANNELS` → warning `LTC_AIR_CHANNEL` (decision): "{label}: booked through {channel}. LTC air tickets must be bought from the airline or an authorised agent".
  2. **Air, not entitled, `ltcType === 'specialRegion'`, `specialSector` ticked, departure ≤ `SPECIAL_DISPENSATION.until`, economy** → full fare, code `LTC_SPECIAL_AIR`, info warning listing the sectors.
  3. **Air, not entitled, otherwise** → `min(fare, entitledClassFare)`, code `LTC_AIR_NOT_ENTITLED`, reason "Level {n} may not fly on LTC: paid the {class} train fare, Rs X". (Level 6–8 also gets the note "Air travel for Levels 6 to 8 is for tours only, not LTC (DoPT 18.01.2018)").
  4. **Train**: class above entitlement (by `TRAIN_CLASS_ORDER`, premium list when `premiumTrain`) → `min(fare, entitledClassFare)`, code `LTC_ABOVE_CLASS`; else full fare, code `LTC_FARE`.
  5. **Road**: `bus`/`acBus` → full fare, `LTC_FARE`; `ownCar`/`taxi` → `min(fare, entitledClassFare)`, code `LTC_OWN_VEHICLE`, reason "Own car or taxi: paid up to the public transport fare, Rs X".
  `needsEntitledFare` is true exactly in cases 1-above-class, 3, 4-above-class, 5-own-vehicle.
  **Ineligible members** (computed in Task 8, passed in as a set): this task exposes
  `export function shareOf(j: LtcJourney, allowed: Paise, memberIds: string[]): Paise` = `Math.round(allowed * memberIds.length / j.memberIds.length)`.

- [ ] **Step 1: Failing tests:** fixture train 2AC by Level 7 → allowed 330000 each; Level 7 by air Kochi→Delhi fare 900000, entitledClassFare 420000 → allowed 420000 with "may not fly" reason; same with `ltcType 'specialRegion'`, `specialSector: true`, Delhi→Srinagar on 2028-09-25 → 900000; on 2028-09-26 → 420000; Level 11 business fare 2400000 entitled 900000 → 900000; own car fare 500000 entitled 300000 → 300000; `needsEntitledFare` true/false table; `shareOf` with 3 members, 2 eligible, allowed 330000 → 220000.
- [ ] **Steps 2–5:** run (FAIL), implement, run (PASS), commit `feat(ltc): fares by the LTC entitlement table`.

### Task 8: Family, block and leave checks

**Files:** Create `src/rules/ltc/checks.ts`; Test `src/rules/ltc/checks.test.ts`

**Interfaces:**
- Produces:
  ```ts
  /** Members whose fare is in question, with the reason. */
  export function ineligibleMembers(c: LtcClaim): { id: string; why: string }[]
  export function memberFlags(c: LtcClaim, fareLines: KindLine[]): KindFlag[]   // one flag per ineligible member
  export function blockCheck(c: LtcClaim): { warnings: KindWarning[]; flags: KindFlag[] }
  export function leaveAndTimeWarnings(c: LtcClaim): KindWarning[]
  ```
  - Ineligible: `father/mother/stepFather/stepMother/sister/brother` with `dependent: false` → "not declared dependent"; `brother` aged ≥ 18 → "not a minor"; children beyond the first two (`son`/`daughter`, in list order) → "more than two children (check the exemption for children born before 20.10.1998)".
  - `memberFlags`: flag id `member:{memberId}`, `lineIds` = fare lines whose journey carries that member, `restricted[lineId]` = the line's allowed minus `shareOf(…, [memberId])`, provisional `'allow'` (the office decides), rule `LTC_FAMILY`, question "{name} ({relation}): {why}. Pay their fare?", options allow (current total) / restrict (total without their shares).
  - Block: `b = blockOf(first departure date)`; if `carriedOver`, count against the previous block and warn (`LTC_CARRY`, warning) when the departure is not in the first year of the block after it. Fresh recruit = `joinedOn` set and first departure before `joinedOn + LTC_ALLOWANCE.freshRecruit.years`. Not allowed when: (normal) `homeTown`/`specialRegion` with `earlier.homeTownThisHalf` or `earlier.homeTown + earlier.allIndia >= 2`; `allIndia` with `earlier.allIndia >= 1` or `earlier.homeTown >= 2`; (fresh recruit) HT count ≥ 3, AII ≥ 1. → whole-claim flag `block`, `lineIds: '*'`, rule `LTC_BLOCK`, provisional `'allow'`, question "The declared LTCs already used in block {label} leave no {type} LTC. Pay this claim?". Info warning always: "Block {label}, {first/second} half. Declared already used: home town {n}, anywhere in India {m}. Check against the service book."
  - Leave and time: journey before `leave.from − 2 days` or after `leave.to + 2 days` → info `LTC_OUTSIDE_LEAVE` ("may be a holiday before or after the leave: check"); claim late: `submittedOn` more than `claimDaysWithAdvance` (advance > 0) / `claimDaysWithoutAdvance` days after the last journey's departure date → warning `LTC_LATE`; advance drawn more than `advanceStartDays` before the first departure → warning `LTC_ADVANCE_START`; `specialRegion` with first departure after `SPECIAL_DISPENSATION.until` → warning `LTC_SPECIAL_ENDED`; `homeTown` with no journey ending at the home town (case- and space-insensitive) → warning `LTC_ROUTE`; `spouseGovtServant` → info "Your spouse is also a Government servant: the same family member can be claimed by only one of you in a block".

- [ ] **Step 1: Failing tests:** father not dependent on 2 tickets of 4 people at 400000 each → flag restricts each line to 300000, provisional allow, totals unchanged until restricted; 3 children → the third is flagged; brother aged 18 flagged, 17 not; block: `homeTownThisHalf` true → `block` flag; fresh recruit joined 2022-01-10 with `earlier.homeTown 2` → no flag; normal officer `allIndia` with `earlier.homeTown 1` → no flag, with `earlier.homeTown 2` → flag; carried over with first departure 2030-06-01 → no carry warning, 2031-01-05 → warning; late claim at day 91 without advance → `LTC_LATE`, day 90 → none; special region ending check at 2028-09-25/26.
- [ ] **Steps 2–5:** run (FAIL), implement, run (PASS), commit `feat(ltc): family, block-year, leave and time checks`.

### Task 9: Leave encashment

**Files:** Create `src/rules/ltc/encashment.ts`; Test `src/rules/ltc/encashment.test.ts`

**Interfaces:**
- Produces: `export function encashmentLine(c: LtcClaim): { line: KindLine | null; warnings: KindWarning[] }`
  - Days = `min(ENCASHMENT.daysPerLtc, ENCASHMENT.careerMax − earlier.encashedDays)`; 0 or less → no line, warning `LTC_ENCASH_MAX` "60 days of leave have already been encashed with LTC".
  - DA from `daOn(leave.from)`; amount = `Math.round((basic + Math.round(basic * pct / 100)) * days / ENCASHMENT.divisor)`.
  - Line `id 'encash'`, `group 'encashment'`, label "Leave encashment, {days} days", claimed = allowed = amount, reason "(Basic Rs B + DA {pct}% Rs D) ÷ 30 × {days} days", rule `LTC_ENCASH`.
  - `daOn(...).stale` → warning `LTC_DA_STALE` (decision): "DA after {from} is not in the app's table. The DA used is {pct}%: check the current rate." Also an info: "Earned leave left after encashment should be checked against the leave account".

- [ ] **Step 1: Failing tests:** fixture (basic 5690000, leave from 2026-05-02 → DA 58% stale → warning) → amount `Math.round((5690000 + 3300200) * 10 / 30)` = 2996733; `earlier.encashedDays 55` → 5 days, amount 1498367 (= round(8990200*5/30)); 60 → no line + warning; `encash: false` → no line.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): leave encashment with LTC`.

### Task 10: LTC entry point, checklist and worked examples

**Files:** Create `src/rules/ltc/calculate.ts`, `src/rules/ltc/checklist.ts`; Test `src/rules/ltc/calculate.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const LTC_ENGINE_VERSION = '1.0.0'
  export function calculateLtc(c: LtcClaim): KindResult
  ```
  Order: `validateLtc` → errors → `emptyResult`; else fare lines, member flags, block check, encashment, leave/time warnings, checklist, then `finishResult` with `c.decisions` and `c.advance`.
  Checklist items (id: text): `tickets` "Tickets of every journey (with fare)"; `boarding` "Boarding passes" (only with air); `leave` "Leave sanction order"; `ltcType` "Declaration: home town / anywhere in India, and LTCs already used in this block"; `family` "Family declaration (who travelled, their age, dependence)"; `advance` "LTC advance sanction order" (only with advance); `encash` "Leave encashment sanction" (only with encashment).

- [ ] **Step 1: Failing tests:** the fixture end to end: lines fare 330000 + 330000 + encashment 2996733 → exact 3656733, total 3656700 (rounded), net 3656700, `provisional` false (no flags), checklist has `tickets`, `leave`, `encash`, no `boarding`; a claim with a non-dependent father → `provisional` true until `decisions: {'member:m4': 'restrict'}` lowers the total; invalid claim → `errors` non-empty and no lines; the result is the same object shape twice in a row (pure: call twice, `toEqual`).
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): work out an LTC claim`. **If the user has supplied worked examples by now, add each as a test here with the amounts the office passed.**

### Task 11: LTC file format and saved draft

**Files:** Create `src/codec/ltcCodec.ts`, `src/ui/ltc/useLtcDraft.ts`, `src/ui/ltc/ltcFactory.ts`; Test `src/codec/ltcCodec.test.ts`, `src/ui/ltc/useLtcDraft.test.tsx`

**Interfaces:**
- Consumes: `makeKindCodec`, `shape.ts` predicates.
- Produces:
  ```ts
  export const LTC_KEYS: readonly string[]   // append-only; starts with 'v','claim','printed','schemaVersion','kind','claimId', … every LtcClaim field name and nested name
  export const ltcCodec: KindCodec<LtcClaim>
  export function isLtcClaim(v: unknown): v is LtcClaim   // strict shape: every field, enum values, money, dates, memberIds strings
  export function ltcFileName(c: LtcClaim): string        // 'LTC-{employeeId or name or officer}-{first departure date or createdOn}.ltcbill'
  export function emptyLtcClaim(today: LocalDate, claimId: string): LtcClaim   // claimId prefix 'LTC-' (newLtcId: same as TA newId with 'LTC-')
  export function useLtcDraft(): [LtcClaim, (c: LtcClaim) => void, () => void]   // localStorage key 'ltc.draft'
  ```
- [ ] **Step 1: Failing tests:** round trip of `ltcHomeTownClaim()`; decisions stripped; a `TAB1:` text → `otherKind`; every enum checked (a journey with `mode: 'ship'` → damaged); draft saved under `ltc.draft` and **`ta.draft` untouched** (set both, edit LTC, TA value unchanged); damaged draft → empty claim.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): .ltcbill file and saved LTC draft`.

### Task 12: LTC form

**Files:** Create `src/ui/ltc/LtcForm.tsx`, `src/ui/ltc/LtcDetails.tsx`, `src/ui/ltc/FamilyRows.tsx`, `src/ui/ltc/LtcJourneyRows.tsx`, `src/ui/ltc/EncashmentBox.tsx`; Modify `src/ui/ltc/LtcSection.tsx`; Test `src/ui/ltc/LtcForm.test.tsx`

**Interfaces:**
- Consumes: `OfficerDetails` (`src/ui/officer/OfficerDetails.tsx`, props `{ officer, set, err }`, reused as is), `TextField`, `MoneyField`, `NumberField`, `SelectField`, `CheckField` (`src/ui/fields.tsx`), `newRowId`, `validateLtc`, `needsEntitledFare`, `blockOf`, `blockLabel`.
- Produces: `export function LtcForm(p: { claim: LtcClaim; onChange: (c: LtcClaim) => void; showAll: boolean }): JSX.Element`

Form, top to bottom (labels exact):
1. **Officer** — `OfficerDetails` (same boxes as the TA form).
2. **LTC details** — "Type of LTC" (Home town / Anywhere in India / Home town converted to North East, J&K, Ladakh or Andaman & Nicobar), "Declared home town", "Place visited" (not for home town), "Date of joining Government service (for the extra LTCs of new entrants)", "Leave from", "Leave to", "Kind of leave", "This LTC is for the previous block (carried over)"; a line under it: "Block {label}, {first/second} half" once a journey has a date.
3. **LTCs already used in this block** — "Home town LTCs already used", "Anywhere-in-India LTCs already used", "A home town LTC was already used in this half of the block", hint "From your service book. The office will check."
4. **Who travelled** — rows: "Relation", "Name", "Age", and for parents, sisters and brothers "Dependent on me and living with me" with hint "Income up to Rs 9,000 a month plus DA (to be confirmed)". Button "Add family member"; a new form starts with one `self` row.
5. **Journeys** — rows: "From", "To", "Mode of travel", "Class travelled" (options by mode, names from TA's `CLASS_NAMES`), "Premium train (Rajdhani, Shatabdi, Duronto, Vande Bharat)" for train, "Date and time of departure", "Who travelled on this ticket" (a tick per family member, by name and relation), "Fare paid for these people (Rs)", "Ticket or PNR number", "Booked through" (air only), "Flight on a special LTC sector" (air, special type only), and — only when `needsEntitledFare` — "Fare of your entitled class for the same journey (Rs)" with hint naming the class (e.g. "AC 2-tier train fare"). Button "Add journey"; "Add return journey" copies the last journey with from/to swapped and no date.
6. **Leave encashment** — "Encash 10 days of earned leave with this LTC", "Days of leave encashed with LTC before (whole career)".
7. **Other** — "My spouse is also a Government servant", "LTC advance taken (Rs)", "Date the advance was drawn", "Date of submitting the claim".
Buttons: "Start new LTC claim" (confirm text as TA's, saying "LTC claim"), "Work out the LTC bill" (shows errors like TA: one alert summary + per-box errors when `showAll`).

- [ ] **Step 1: Failing tests:** labels present; adding a member then a journey shows that member's tick box; level 7 + air shows the entitled-fare box with the train class in its hint, level 9 + economy does not; "Add return journey" swaps places; a full claim typed in (use the fixture values) then "Work out the LTC bill" goes to `#/ltc/result`; missing fields show the summary alert and stay; nothing typed in LTC changes `localStorage['ta.draft']`.
- [ ] **Steps 2–5:** run, implement (phone layout: same `.card`, `.field` classes as the TA form), run, commit `feat(ltc): the LTC claim form`.

### Task 13: LTC result and printout

**Files:** Create `src/ui/kinds/KindLinesTable.tsx`, `src/ui/kinds/KindWarnings.tsx`, `src/ui/kinds/KindTotals.tsx`, `src/ui/kinds/KindDecisions.tsx` (same markup and CSS classes as TA's `LinesTable`, `WarningsList`, `Totals`, `DecisionPanel`, but typed on `KindLine`/`KindWarning`/`KindResult`/`KindFlag` and printing `line.rule` text), `src/ui/ltc/LtcResult.tsx`, `src/ui/ltc/print/ltcForm.ts`, `src/ui/ltc/print/LtcPrintable.tsx`; Modify `src/ui/print/print.css` (LTC printable classes only, under `.ltc-print`); Test `src/ui/ltc/print/ltcForm.test.ts`, `src/ui/ltc/LtcResult.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface LtcFormModel { title: string; officer: { label: string; value: string }[]; ltc: { label: string; value: string }[];
    family: { n: number; name: string; relation: string; age: number }[];
    journeys: { n: number; date: string; from: string; to: string; mode: string; persons: number; fare: string; allowed: string; ticket: string }[];
    encashment: string | null; totals: { label: string; value: string }[]; declarations: string[]; certificates: string[] }
  export function ltcFormOf(c: LtcClaim, r: KindResult): LtcFormModel
  ```
  Title: "CLAIM FOR LEAVE TRAVEL CONCESSION" (sub-title "Central Civil Services (Leave Travel Concession) Rules, 1988 — layout TO CONFIRM against the office form").
  Certificates (exact text, standard GoI form wording):
  1. "Certified that the journey was performed by me / my family members as stated above."
  2. "Certified that my wife / husband is not employed in Government service, or, if employed, has not claimed the concession for the same members for this block." (shown with the spouse box value)
  3. "Certified that the family members for whom the concession is claimed are wholly dependent on me and residing with me."
  4. "Certified that I have not already availed of the concession for the block / half-block for which it is now claimed."
  5. "Certified that the fares claimed are for the class of accommodation actually used and not above my entitlement, or the excess is not claimed."
  Declarations: the "already used" figures and encashed days as entered.
  Screen: `LtcResult` shows the bill (KindLinesTable, KindWarnings, KindTotals), "Print or save as PDF" (window.print, title "LTC Bill - {name} - {first date}"), "Download .ltcbill". Printout: the form model, then an annexure of every line with reason and rule. No QR (R3).
- [ ] **Step 1: Failing tests:** `ltcFormOf(fixture, calculateLtc(fixture))` → 3 family rows, 2 journey rows with "Rs 3,300.00", encashment "10 days: Rs 29,967.33", totals include "Net payable Rs 36,567.00", five certificates; LtcResult: download gives a file named `LTC-…-2026-05-02.ltcbill` whose text starts `LTC1:`; the printable has no `img`.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): worked-out LTC bill and printout`.

### Task 14: LTC checker

**Files:** Create `src/ui/ltc/LtcChecker.tsx`; Test `src/ui/ltc/LtcChecker.test.tsx`

**Interfaces:**
- Consumes: `ltcCodec.decode`, `calculateLtc`, `compareKind`, `kindFailureMessage`, `KindDecisions`, `KindStore` (Task 3), `readText` (`src/ui/readText.ts`).
- Produces: `export function LtcChecker(p: { store: KindStore<LtcEntry> }): JSX.Element` (LtcEntry from Task 15; to keep order, Task 14 may define `LtcEntry` in `src/register/ltcEntry.ts` and Task 15 extends it).
  Flow, like the TA checker: "Open an .ltcbill file" → work out again → "No differences from the printed bill" or a diff table; flags answered with Allow/Restrict; "Pass bill" stores the entry and says "{claimId} is in the LTC register". Kept mounted (hidden) while other LTC screens are open, as TA does.
- [ ] **Step 1: Failing tests:** opens a fixture file and shows no differences; a file whose printed total was edited shows the difference; a `TAB1:` file says "This is a TA bill, not an LTC bill. Open it in the TA bill tab."; a `MED1:` file likewise; a damaged file; passing twice says it is already in the register.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): checker for LTC bills`.

### Task 15: LTC register, checks and Excel

**Files:** Create `src/register/ltcEntry.ts`, `src/register/ltcChecks.ts`, `src/register/ltcExcel.ts`, `src/ui/ltc/LtcRegister.tsx`; Test `src/register/ltcChecks.test.ts`, `src/register/ltcExcel.test.ts`, `src/ui/ltc/LtcRegister.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface LtcEntry extends KindEntryBase { officerKey: string; officerName: string; employeeId: string; payLevel: number; ltcType: LtcType;
    block: string; half: 1 | 2; firstDate: LocalDate; encashedDays: number; totalClaimed: Paise; totalAllowed: Paise; advance: Paise; netPayable: Paise;
    lines: KindLine[]; decisions: Record<string, Decision>; ratesVersion: string; engineVersion: string; claim: LtcClaim }
  export function ltcEntryFrom(c: LtcClaim, r: KindResult, passedAt: LocalDateTime): LtcEntry
  export function ltcRegisterIssues(entries: LtcEntry[]): { claimIds: string[]; message: string }[]
  export async function exportLtcRegister(entries: LtcEntry[], today: LocalDate): Promise<void>   // 'LTC-register-{today}.xlsx'
  ```
  `officerKey` = same rule as TA's `officerKey` in `src/register/overlap.ts` (import it).
  Issues: same officer, same block, two home-town LTCs in the same half (or a third home town LTC for a non-fresh officer) → "{name}: two home town LTCs in block {b}, {half} half ({ids})"; two anywhere-in-India in a block → "{name}: two anywhere-in-India LTCs in block {b}"; encashed days across passed bills + the largest declared `earlier.encashedDays` > 60 → "{name}: leave encashed with LTC adds up to {n} days (limit 60)".
  Excel sheets: "LTC register" (Claim ID, Passed on, Employee ID, Name, Pay level, LTC type, Block, Half, First journey, Encashed days, Claimed (Rs), Allowed (Rs), Advance (Rs), Net payable (Rs)) and "LTC lines" (Claim ID, Item, Date, Claimed (Rs), Allowed (Rs), Reason, Rule). Load SheetJS with `await import('xlsx')` (lazy, as TA's export is loaded).
- [ ] **Step 1: Failing tests:** the three issues and no false alarm for two officers; Excel headers exactly as above and money columns as numbers (read back with SheetJS as `excel.test.ts` does); register screen lists newest first and shows issues in a region "LTC bills to check".
- [ ] **Steps 2–5:** run, implement, run, commit `feat(ltc): LTC register with block and encashment checks, Excel export`.

### Task 16: README and end-to-end check

**Files:** Modify `README.md` (new section "LTC claims" in plain words: what the tab does, what it cannot know (R6), TO CONFIRM items, files and storage are separate from TA), `scripts/e2e-check.mjs` (an LTC run), `src/ui/App.test.tsx` only if needed for nothing else.

- [ ] **Step 1:** add to the e2e script, after the TA run: open `#/ltc`, fill the fixture claim through the form, work it out, check "Rs 36,567.00", download the `.ltcbill`, open it in the LTC checker ("No differences"), pass it, see it in the LTC register, export Excel (file name starts `LTC-register-`), check every LTC screen fits 360 px, and the existing "no request left the app" and "no console errors" checks still cover the LTC pages. Also open the `.ltcbill` in the TA checker and check the "Open it in the LTC tab" message.
- [ ] **Step 2: Run** `npm run check:e2e` — Expected: every check PASS (TA checks unchanged).
- [ ] **Step 3:** README section; `npm test` and `npm run build` green.
- [ ] **Step 4: Commit** `docs: LTC claims in the README; e2e LTC run`.

### Task 17 (gated): LTC PFMS entry sheet

Build only when the user has sent a saved copy of the PFMS LTC claim page (as was done for RPR-14 TA - Tour). Then
follow the pattern of `src/ui/pfms/pfmsSheet.ts` + `PfmsScreen.tsx` in new files `src/ui/ltc/pfms/…`, with a new
"PFMS sheet" link in the LTC screen menu, values from `calculateLtc`, no Copy buttons, plain text selectable on a click.
Write the task's own tests from the saved page's field list before code. **If the page has not been supplied, skip
this task and say so in the final message.**

---

## Self-review notes
- Spec coverage: family, blocks (normal, fresh recruit, carry-over, special dispensation), class table incl. Level 6–8, air channels, road/own car, no DA/hotel (no such lines exist), encashment with DA and the 60-day cap, advance 90%/30 days, claim time limits, declarations, printout, checker, register checks, Excel, separate tabs — Tasks 4–16; PFMS — Task 17 (gated).
- Not built (by design): fare ceilings like "LTC-80" (the scoping doc marks them uncertain; a warning `LTC_AIR_FARE_CHECK` info "Check the fare against the cheapest economy fare on the day" is added in Task 7 for every air journey).
