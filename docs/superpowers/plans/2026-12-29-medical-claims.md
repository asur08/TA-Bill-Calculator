# Medical Claims (CGHS) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fill the **Medical** tab: an officer prepares a medical reimbursement claim (self or family, CGHS rules), the
app works out the admissible amount line by line at CGHS rates, prints the claim, and the office checks, passes and
exports it — with health details kept private and TA and LTC untouched.

**Architecture:** Same "kind" pattern as LTC: claim type, rules and rates under `src/rules/medical/`, file format
`MED1:` (`.medbill`), draft `med.draft`, register database `med-register`, screens under `src/ui/medical/`. The CGHS
rate list (about 2,000 procedures) is a **separate data file** loaded only when the Medical tab is opened, and is passed
into the rules as an argument, so the rules stay pure and testable with a small test rate list.

**Tech Stack:** as the LTC plan (React 19, TypeScript, Vite 8, Vitest 5, lz-string, idb, SheetJS lazy, Playwright e2e).

**Spec:** `docs/superpowers/plans/2026-12-29-ltc-and-medical-scoping.md` (Part 2 Medical, Part 3), the user's
instruction to keep LTC and Medical on separate tabs without disturbing TA, and the LTC plan's rulings R1–R5.

**Depends on:** LTC plan `2026-12-29-ltc-claims.md` **Tasks 1–4** (kinds result/totals, kind codec, kind store, tabs)
and the shared `src/ui/kinds/*` components from its **Task 13**. If Medical is built before LTC, do those first.

**Branch:** `ltc-and-medical`.

## Global Constraints

- All the LTC plan's Global Constraints apply (no backend, nothing leaves the browser, pure rules, paise, final total rounded to the rupee, TA unchanged, 360 px phone, A4, plain words, test-first).
- **Every medical figure** (ward bands, rate factors, room rents, time limits) lives in `src/rules/medical/medRates.ts`; procedure rates live only in the rate-list data file. Values marked `toConfirm: true` show "TO CONFIRM".
- **Privacy:** health details (diagnosis, patient's name) never go into the register, the Excel export, a QR code or a file name. A medical bill has no QR code.
- Scope: **CGHS beneficiaries who are serving officers**. CS (MA) Rules (officers outside CGHS areas) are **not** in this plan (Phase C in the scoping doc).

## Rulings in this plan

- **M1 The rate list is data, not code.** Shipped as `src/rules/medical/data/cghs-rates.json`. Until the official list is entered (Task 13, gated), the committed file has **no items** and the Medical tab says plainly: "The CGHS rate list has not been added yet. Amounts are shown as claimed and every item needs a decision." The app never ships invented rates.
- **M2 The app does not judge medicine.** Whether it was an emergency, whether a treatment was needed, and which CGHS code matches a bill line are decisions for the doctor / CMO / controlling authority. The app works out amounts for what is entered and turns every judgement into a flag the checker answers (Allow / Restrict), like TA's flagged items.
- **M3 Hospital city type is chosen per claim** (Tier I / II / III), default **Tier II for Kochi (TO CONFIRM)**, because the rate depends on the hospital's city, not the office's.
- **M4 Ward used for rates** = the lower of the officer's entitled ward and the ward actually taken.
- **M5 Diagnosis** is a short optional free-text box, kept in the claim (the office needs it on the form), stripped from the register copy and from Excel. The form tells the officer the draft stays in this browser and to use "Start new medical claim" on a shared computer.

## Before Task 1 (rule confirmation gate)

Ask the user for: the CGHS rate notification of 03.10.2025 (rates from 13.10.2025) with Kochi's city tier; the ward
entitlement OM of 28.10.2022; the room-rent / ICU figures now in force; the time limit for serving employees'
medical claims; the office's medical claim form; whether all officers hold CGHS cards. **If not answered, build with
the values below, all `toConfirm: true`.**

## Review Focus

1. **The rate list is empty or an item has no CGHS code**: the bill still works out (amount as claimed, flagged), never Rs 0 silently and never a crash; the screen says why.
2. **Officer entitled to a private ward who stayed in a general ward** (and the reverse): rates and room rent use the lower ward (M4), and the reason says which ward was used.
3. **Stay longer than the package days, discharged on the day of admission, or discharge before admission**: extra days shown as a warning; same-day = 1 day (day care); reversed dates are a form error.
4. **Health details leaking**: the register copy, the Excel file and the `.medbill` file name never contain the diagnosis or the patient's name (tested by searching the outputs for a marker string).
5. **A damaged or hand-edited rate list file** (missing rate, negative rate, duplicate code): the loader refuses it with a message naming the problem, and the app falls back to M1's "no rate list" behaviour.

Each has its test in Tasks 2, 4, 5, 10/11, 2.

---

### Task 1: Medical claim type, rates and ward entitlement

**Files:** Create `src/rules/medical/types.ts`, `src/rules/medical/medRates.ts`, `src/rules/medical/index.ts`, `src/rules/medical/fixtures.ts`; Test `src/rules/medical/medRates.test.ts`

**Interfaces:**
- Produces (types.ts):
  ```ts
  export const MED_SCHEMA_VERSION = 1
  export type Ward = 'general' | 'semiPrivate' | 'private'
  export type Tier = 'I' | 'II' | 'III'
  export type HospitalKind = 'nabh' | 'nonNabh' | 'superSpeciality'
  export type TreatmentType = 'emergency' | 'referral' | 'opd'
  export type PatientRelation = 'self' | 'spouse' | 'son' | 'daughter' | 'father' | 'mother' | 'other'
  export type ItemGroup = 'package' | 'procedure' | 'investigation' | 'consultation' | 'room' | 'icu' | 'medicine' | 'implant' | 'other'
  export interface MedItem { id: string; group: ItemGroup; code: string /* CGHS code, '' if none */; description: string;
    /** times done, or days for room/icu */ qty: number; amountPaid: Paise; billNo: string }
  export interface MedClaim { schemaVersion: 1; kind: 'medical'; claimId: string; createdOn: LocalDate; submittedOn: LocalDate;
    officer: Officer; cghsCardNo: string;
    patient: { relation: PatientRelation; name: string; age: number; dependent: boolean };
    treatment: { type: TreatmentType; hospitalName: string; hospitalCity: string; tier: Tier; empanelled: boolean; hospitalKind: HospitalKind;
      wardTaken: Ward; admitted: LocalDate | ''; discharged: LocalDate | ''; referralNo: string; emergencyCertificate: boolean; diagnosis: string };
    items: MedItem[]; advance: Paise; decisions: Record<string, Decision> }
  ```
- Produces (medRates.ts), each with source and `toConfirm: true` unless the user confirms:
  - `MED_RATES_VERSION = 'med-rates-2026-12-29'`
  - `WARD_ENTITLEMENT = [{ from: '2022-10-28', source: 'MoHFW OM S.11011/1/2016-CGHS(P)/EHS dt 28.10.2022', bands: [{ upTo: 3650000, ward: 'general' }, { upTo: 5050000, ward: 'semiPrivate' }, { upTo: null, ward: 'private' }] }]` and `wardOf(basicPay: Paise, date: LocalDate): Ward`
  - `TIER_FACTOR: Record<Tier, number> = { I: 1, II: 0.9, III: 0.8 }` (sources disagree on Tier II: 0.81 or 0.9)
  - `HOSPITAL_FACTOR: Record<HospitalKind, number> = { nabh: 1, nonNabh: 0.85, superSpeciality: 1.15 }`
  - `WARD_FACTOR: Record<Ward, number> = { general: 0.95, semiPrivate: 1, private: 1.05 }`
  - `ROOM_RENT_PER_DAY: Record<Ward, Paise> = { general: 150000, semiPrivate: 300000, private: 450000 }`, `ICU_PER_DAY = 540000` (from 2023-04-12)
  - `DEFAULT_TIER: Tier = 'II'` with note "Kochi — TO CONFIRM"
  - `MED_TIME_LIMIT_DAYS = 180`, `MED_ADVANCE_SHARE = 0.9`
  - `WARD_ORDER: Ward[] = ['general', 'semiPrivate', 'private']` and `lowerWard(a, b)`
- `fixtures.ts`: `testRateBook()` (3 items: `P-101` "Laparoscopic cholecystectomy", package, rate 3000000, wardAdjust true, packageDays 3; `C-1` "Consultation (in-patient)", consultation, 35000, wardAdjust false; `I-201` "Ultrasound abdomen", investigation, 80000, wardAdjust false) and `referralClaim()`: Level 7, basic 5690000 (entitled private), patient spouse aged 40 dependent, referral to an empanelled NABH hospital in Kochi, Tier II, ward taken semiPrivate, admitted 2026-06-01, discharged 2026-06-05, items: P-101 qty 1 paid 3500000; C-1 qty 2 paid 80000; I-201 qty 1 paid 60000; room qty 1 paid 400000 ("extra day"); medicine qty 1 paid 125050; submitted 2026-06-20; advance 0.

- [ ] **Step 1: Failing tests:** `wardOf(3650000, '2026-01-01') === 'general'`, `3650100 → 'semiPrivate'`, `5050000 → 'semiPrivate'`, `5050100 → 'private'`; `lowerWard('private', 'semiPrivate') === 'semiPrivate'`; factors and rents are the values above.
- [ ] **Steps 2–5:** run `npx vitest run src/rules/medical` (FAIL), implement, run (PASS; `npm test` green; R5 if the guard trips), commit `feat(medical): claim type, CGHS ward and rate factors`.

### Task 2: The CGHS rate list: format, loader and importer

**Files:** Create `src/rules/medical/rateBook.ts`, `src/rules/medical/data/cghs-rates.json` (`{"version":"none","source":"","effectiveFrom":"2025-10-13","base":"Tier I, NABH, semi-private","items":[]}`), `src/rules/medical/rateBookImport.ts`, `scripts/cghs-import.mjs`, `src/ui/medical/useRateBook.ts`; Test `src/rules/medical/rateBook.test.ts`, `src/rules/medical/rateBookImport.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface RateItem { code: string; name: string; group: Exclude<ItemGroup, 'room' | 'icu' | 'medicine' | 'other'>; rate: Paise; wardAdjust: boolean; packageDays?: number }
  export interface RateBook { version: string; source: string; effectiveFrom: LocalDate; base: string; items: RateItem[] }
  export type RateBookCheck = { ok: true; book: RateBook } | { ok: false; problems: string[] }
  export function checkRateBook(raw: unknown): RateBookCheck   // problems: 'Item {i}: rate is missing or not a whole number of paise', 'Code {c} appears twice', 'Item {i}: group must be one of …', 'Item {i}: package days must be 1 to 60'
  export function findItem(book: RateBook, code: string): RateItem | undefined   // code compared trimmed, case-insensitive
  export function searchItems(book: RateBook, text: string, limit?: number): RateItem[]  // words in any order, in code or name; default limit 20
  /** Rows from the official list as typed/exported: { code, name, group, rate (rupees, string or number), wardAdjust ('Y'/'N'), packageDays } */
  export function rowsToRateBook(rows: Record<string, unknown>[], meta: { version: string; source: string; effectiveFrom: LocalDate }): RateBookCheck
  export function useRateBook(): { book: RateBook; empty: boolean; problem: string | null }   // dynamic import of the JSON; on a failed check: empty book + problem text
  ```
  `scripts/cghs-import.mjs <input.xlsx|csv> <version> <source> <effectiveFrom>` reads the first sheet with SheetJS, calls
  `rowsToRateBook`, prints a report (items, duplicates, problems) and writes `src/rules/medical/data/cghs-rates.json` only when there are no problems.
- [ ] **Step 1: Failing tests:** the empty committed file passes `checkRateBook` with 0 items; `testRateBook()` passes; duplicate code, negative rate, rate 12.5 (not whole paise), unknown group, packageDays 0 each give their problem text; `rowsToRateBook` turns `{code:'P-101', name:'Lap chole', group:'package', rate:'30,000', wardAdjust:'Y', packageDays:'3'}` into rate 3000000; `searchItems(book, 'chole lap')` finds P-101; `findItem(book, ' p-101 ')` finds it.
- [ ] **Steps 2–5:** run (FAIL), implement (the JSON is imported with `import('./data/cghs-rates.json')` so Vite splits it out of the main bundle), run (PASS), commit `feat(medical): CGHS rate list format, checker and importer`.

### Task 3: Medical validation

**Files:** Create `src/rules/medical/validate.ts`; Test `src/rules/medical/validate.test.ts`

**Interfaces:** `export function validateMed(c: MedClaim, book: RateBook): ValidationError[]`

Errors (exact): officer fields as TA; "Enter your CGHS card number"; "Choose the patient's relation"; "Enter the patient's age" (0–120); "Enter the hospital's name"; "Enter the hospital's city"; "Enter the date of admission" (not for `opd`); "Enter the date of discharge" (not for `opd`); "Discharge cannot be before admission"; "Add the items of the hospital bill"; per item: "Enter what this item is", "Enter the amount paid", "Enter how many (or days)" (qty whole 1–365), "This code is not in the CGHS rate list" (code given, list not empty, not found); "Enter the date the advance was drawn" is **not** needed (medical advance has no start rule).
- [ ] **Steps 1–5:** failing tests from `referralClaim()` (valid → `[]`) breaking one field each; run; implement; run; commit `feat(medical): check the medical claim before working it out`.

### Task 4: Item rates and lines

**Files:** Create `src/rules/medical/items.ts`, `src/rules/medical/rules.ts` (rule id → label record, as LTC's); Test `src/rules/medical/items.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface RateContext { tier: Tier; hospitalKind: HospitalKind; empanelled: boolean; type: TreatmentType; ward: Ward /* M4 ward */ }
  export function rateContextOf(c: MedClaim): RateContext
  /** One unit, in paise: base × tier × hospital × (ward factor if wardAdjust), rounded to the paisa. Non-empanelled → non-NABH factor whatever the kind. */
  export function cghsRate(item: RateItem, ctx: RateContext): Paise
  export function itemLines(c: MedClaim, book: RateBook): { lines: KindLine[]; flags: KindFlag[]; warnings: KindWarning[] }
  ```
  Per item (`id: 'item:' + item.id`, group = item group, label "{description} ({code} × {qty})" or without the code part):
  - package / procedure / investigation / consultation **with a code found**: allowed `min(paid, cghsRate × qty)`, rule `MED_CGHS_RATE`, reason "CGHS rate Rs R × {qty} ({tier}, {hospital kind}, {ward} ward)".
  - same groups **without a code, or the list is empty**: allowed = paid, flag `code:{id}` (provisional `allow`, restricted 0) "No CGHS rate chosen for '{description}'. Pay as claimed?", rule `MED_NO_CODE`.
  - room: allowed `qty × min(paid / qty, ROOM_RENT_PER_DAY[ward])` (per-day rounding: compute `min(Math.round(paid/qty), rent) * qty`, then `min(that, paid)`), rule `MED_ROOM`; icu: same with `ICU_PER_DAY`, rule `MED_ICU`.
  - medicine: allowed = paid, rule `MED_MEDICINE`, reason "Medicines at the price paid (prescriptions and pharmacy bills to be attached)".
  - implant / other: allowed = paid, flag `item:{id}` provisional `allow`, restricted 0, rule `MED_IMPLANT` / `MED_OTHER`, question "'{description}': is this admissible (implants at their CGHS ceiling rate)?".
  - Warning when the ward taken is above entitlement: `MED_WARD_ABOVE` "Stayed in a {taken} ward; entitled to {entitled}. Rates of the {entitled} ward are used."
  - Warning `MED_NO_RATEBOOK` once when the list is empty (M1 text).
- [ ] **Step 1: Failing tests (with `testRateBook()` and `referralClaim()`):** P-101 rate = 3000000 × 0.9 × 1 × 1 (semiPrivate) = 2700000, allowed 2700000 of 3500000; C-1: 31500 × 2 = 63000 of 80000; I-201: 72000 vs paid 60000 → 60000; room 1 day paid 400000 → 300000; medicine 125050 → 125050; the same claim with `empanelled: false, type: 'emergency'` → P-101 at 3000000 × 0.9 × 0.85 = 2295000; ward taken `general` for a private-ward officer → P-101 × 0.95 = 2565000 and room limit 150000; ward taken `private` by a general-ward officer → warning and general rates; empty rate list → every coded item allowed as paid with a `code:` flag and one `MED_NO_RATEBOOK` warning.
- [ ] **Steps 2–5:** run (FAIL), implement, run (PASS), commit `feat(medical): CGHS rates for each bill item`.

### Task 5: Treatment checks, entry point and checklist

**Files:** Create `src/rules/medical/checks.ts`, `src/rules/medical/calculate.ts`, `src/rules/medical/checklist.ts`; Test `src/rules/medical/calculate.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export const MED_ENGINE_VERSION = '1.0.0'
  export function stayDays(c: MedClaim): number   // discharged − admitted, minimum 1 (day care); 0 for opd
  export function treatmentChecks(c: MedClaim, book: RateBook): { flags: KindFlag[]; warnings: KindWarning[] }
  export function calculateMedical(c: MedClaim, book: RateBook): KindResult
  ```
  Checks:
  - `emergency` at a non-empanelled hospital without `emergencyCertificate` → whole-claim flag `emergency` (`'*'`, provisional `allow`, restricted {}), rule `MED_EMERGENCY`, "No emergency certificate from the hospital. Accept this as an emergency?".
  - `referral` with `empanelled: false` → whole-claim flag `referral`, "Referred, but the hospital is not on the CGHS list. Pay this claim?"; `referral` with empty `referralNo` → warning `MED_REFERRAL_NO`.
  - Patient `father`/`mother`/`other` with `dependent: false` → whole-claim flag `dependent` "{relation} not declared dependent. Pay this claim?".
  - Package stay: for each package item with `packageDays`, `stayDays > packageDays` → warning `MED_LONG_STAY` "Stay of {n} days is longer than the {d}-day package. Extra days are paid only as room rent and items, with the hospital's reasons."
  - Late: `submittedOn` more than `MED_TIME_LIMIT_DAYS` after discharge (or after the last date for opd: use `submittedOn` vs `createdOn` — opd has no dates, so skip) → warning `MED_LATE`.
  - `advance > 0` → info "Medical advance is up to 90% of the hospital's estimate".
  Checklist: `form` "Medical claim form, signed"; `card` "Copy of the CGHS card"; `discharge` "Discharge summary" (not opd); `bill` "Final hospital bill with item-wise break-up, and payment receipts"; `prescriptions` "Prescriptions and pharmacy bills" (with medicine items); `emergency` "Emergency certificate from the hospital" (emergency); `referral` "CGHS referral slip" (referral); `dependent` "Dependence declaration" (parents/other).
- [ ] **Step 1: Failing tests:** `referralClaim()` end to end: lines 2700000 + 63000 + 60000 + 300000 + 125050 = exact 3248050, total 3248100, `MED_LONG_STAY` warning (4 days > 3), not provisional (no flags), checklist has `discharge`, `bill`, `prescriptions`, `referral`; emergency without certificate → provisional, and `decisions: {emergency: 'restrict'}` → total 0; same-day admission/discharge → `stayDays` 1; the function is pure (twice → equal).
- [ ] **Steps 2–5:** run, implement, run, commit `feat(medical): work out a medical claim`.

### Task 6: Medical file format and saved draft

**Files:** Create `src/codec/medCodec.ts`, `src/ui/medical/useMedDraft.ts`, `src/ui/medical/medFactory.ts`; Test `src/codec/medCodec.test.ts`, `src/ui/medical/useMedDraft.test.tsx`

**Interfaces:**
- Produces: `MED_KEYS` (append-only), `medCodec: KindCodec<MedClaim>`, `isMedClaim(v): v is MedClaim`, `medFileName(c): string` = `'MED-{employeeId or officer name or officer}-{admitted or createdOn}.medbill'` (**no patient name, no diagnosis**), `emptyMedClaim(today, claimId)` (id prefix `MED-`, tier `DEFAULT_TIER`, patient `self`), `useMedDraft()` (key `med.draft`).
- [ ] **Step 1: Failing tests:** round trip; `LTC1:` → otherKind; enum checks; `medFileName` of a claim whose diagnosis is `ZZSECRET` and patient name `QQNAME` contains neither; `ta.draft` and `ltc.draft` untouched by medical edits.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(medical): .medbill file and saved medical draft`.

### Task 7: Medical form with the CGHS procedure picker

**Files:** Create `src/ui/medical/MedForm.tsx`, `src/ui/medical/PatientBox.tsx`, `src/ui/medical/TreatmentBox.tsx`, `src/ui/medical/ItemRows.tsx`, `src/ui/medical/CodePicker.tsx`; Modify `src/ui/medical/MedSection.tsx` (replace the placeholder); Test `src/ui/medical/MedForm.test.tsx`, `src/ui/medical/CodePicker.test.tsx`

**Interfaces:**
- Consumes: `OfficerDetails`, field components, `useRateBook`, `searchItems`, `findItem`, `wardOf`, `validateMed`.
- Produces: `export function MedForm(p: { claim: MedClaim; onChange: (c: MedClaim) => void; showAll: boolean; book: RateBook; bookEmpty: boolean }): JSX.Element`;
  `export function CodePicker(p: { book: RateBook; value: string; onPick: (item: RateItem | null) => void; label: string }): JSX.Element` — a text box (label "CGHS code or name") with a list of up to 20 matches (role `listbox`, options `"{code} — {name} (Rs {rate})"` showing the Tier I base rate), arrow keys + Enter, a "No code" button; picking fills `code` and, when empty, `description` and `group`.

Form sections (labels exact): **Officer** (OfficerDetails), "CGHS card number", a line "Entitled ward: {ward} (from basic pay)". **Patient**: "Patient is" (Self / Spouse / Son / Daughter / Father / Mother / Other dependent), "Patient's name", "Age", "Dependent on me (income within the limit)" (parents/other). **Treatment**: "Kind of treatment" (Emergency / On CGHS referral / Medicines and tests (no admission)), "Hospital name", "Hospital city", "City type of the hospital" (Tier I / II / III, hint "Kochi: Tier II (to be confirmed)"), "Hospital is on the CGHS list", "Hospital type" (NABH / Non-NABH / Super speciality), "Ward taken" (General / Semi-private / Private), "Date of admission", "Date of discharge", "CGHS referral number" (referral), "Hospital gave an emergency certificate" (emergency), "Illness or treatment (short; kept only on this computer and on the printed form)". **Bill items**: rows with "Kind of item" (Package / Procedure / Test / Consultation / Room rent / ICU / Medicines / Implant / Other), the CodePicker (for package, procedure, test, consultation), "What it is", "How many (or days)", "Amount paid (Rs)", "Hospital bill number". Button "Add bill item". **Other**: "Medical advance taken (Rs)", "Date of submitting the claim". When the rate list is empty, a notice at the top (M1 text). Buttons "Start new medical claim" (also the privacy hint M5) and "Work out the medical bill".
- [ ] **Step 1: Failing tests:** labels present; with `testRateBook()`, typing "chole" lists P-101 and Enter fills the code and description; "Room rent" rows have no picker; entitled ward line says "Private" for basic Rs 56,900; empty rate list shows the notice; a complete claim goes to `#/med/result`; the TA and LTC drafts are not changed.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(medical): the medical claim form with a CGHS code picker`.

### Task 8: Medical result and printout

**Files:** Create `src/ui/medical/MedResult.tsx`, `src/ui/medical/print/medForm.ts`, `src/ui/medical/print/MedPrintable.tsx`; Modify `src/ui/print/print.css` (classes under `.med-print` only); Test `src/ui/medical/print/medForm.test.ts`, `src/ui/medical/MedResult.test.tsx`

**Interfaces:**
- Produces: `export interface MedFormModel { title: string; officer: {label: string; value: string}[]; patient: {label: string; value: string}[]; treatment: {label: string; value: string}[]; items: { n: number; item: string; code: string; qty: number; paid: string; cghsRate: string; allowed: string }[]; totals: {label: string; value: string}[]; certificates: string[] }` and `medFormOf(c: MedClaim, r: KindResult, book: RateBook): MedFormModel`.
  Title "MEDICAL REIMBURSEMENT CLAIM (CGHS) — SERVING EMPLOYEE" (sub-title "Layout TO CONFIRM against the office form"). Certificates:
  1. "Certified that the patient is a member of my family and wholly dependent on me (where not self)."
  2. "Certified that the treatment was taken in an emergency / on CGHS referral as stated above, and the bills attached are genuine."
  3. "Certified that I have not claimed and will not claim this amount from any other source (insurance or otherwise), or the amount received is stated."
  4. "Certified that the amounts claimed were actually paid by me."
  Screen: bill, warnings, totals, decisions note, "Print or save as PDF" (title "Medical Bill - {officer name} - {admitted}" — officer's name, not the patient's), "Download .medbill", and **"Clear this claim from this computer"** (asks to confirm, then empties the draft, M5). No QR.
- [ ] **Step 1: Failing tests:** model from `referralClaim()` has 5 item rows with the CGHS rate column "Rs 27,000.00" for P-101 and "—" for medicines, total "Rs 32,481.00"; the printable has no `img`; the print title has no patient name; "Clear this claim" empties `med.draft`.
- [ ] **Steps 2–5:** run, implement, run, commit `feat(medical): worked-out medical bill and printout`.

### Task 9: Medical checker

**Files:** Create `src/ui/medical/MedChecker.tsx`; Test `src/ui/medical/MedChecker.test.tsx`

**Interfaces:** `export function MedChecker(p: { store: KindStore<MedEntry>; book: RateBook }): JSX.Element` — same flow as the LTC checker (open `.medbill`, work out again with this computer's rate list, compare, answer flags, pass). If the bill's `ratesVersion` differs from this computer's rate list version, the version note says "Rate list: the bill used {a}, this computer has {b}".
- [ ] **Steps 1–5:** failing tests (no differences; edited total; TA and LTC files give the other-tab message; damaged; rate-list version note), run, implement, run, commit `feat(medical): checker for medical bills`.

### Task 10: Medical register (privacy-stripped), duplicate bill check and Excel

**Files:** Create `src/register/medEntry.ts`, `src/register/medChecks.ts`, `src/register/medExcel.ts`, `src/ui/medical/MedRegister.tsx`; Test `src/register/medEntry.test.ts`, `src/register/medChecks.test.ts`, `src/register/medExcel.test.ts`, `src/ui/medical/MedRegister.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export interface MedEntry extends KindEntryBase { officerKey: string; officerName: string; employeeId: string; payLevel: number;
    patientRelation: PatientRelation; patientAge: number; hospitalName: string; admitted: LocalDate | ''; discharged: LocalDate | '';
    billNos: string[]; totalClaimed: Paise; totalAllowed: Paise; advance: Paise; netPayable: Paise; lines: KindLine[];
    decisions: Record<string, Decision>; ratesVersion: string; engineVersion: string; claim: MedClaim /* with patient.name '' and treatment.diagnosis '' */ }
  export function medEntryFrom(c: MedClaim, r: KindResult, passedAt: LocalDateTime): MedEntry
  export function medRegisterIssues(entries: MedEntry[]): { claimIds: string[]; message: string }[]
  export async function exportMedRegister(entries: MedEntry[], today: LocalDate): Promise<void>   // 'Medical-register-{today}.xlsx'
  ```
  Issues: the same hospital (name + city, trimmed, case-insensitive) and the same non-empty bill number on two passed claims → "Hospital bill {no} ({hospital}) is on two claims: {ids}"; overlapping hospital stays for the same officer and the same patient relation → "{name}: two claims for overlapping stays ({ids})".
  Excel: "Medical register" (Claim ID, Passed on, Employee ID, Name, Pay level, Patient (relation), Patient age, Hospital, Admitted, Discharged, Claimed (Rs), Allowed (Rs), Advance (Rs), Net payable (Rs)); "Medical lines" (Claim ID, Item, Code, Claimed (Rs), Allowed (Rs), Reason, Rule). **No diagnosis, no patient name.**
- [ ] **Step 1: Failing tests:** `medEntryFrom` of a claim with diagnosis `ZZSECRET` and patient name `QQNAME` → `JSON.stringify(entry)` contains neither; the Excel workbook (written to a buffer in the test, as `excel.test.ts` does) contains neither; duplicate bill and overlap issues found, no false alarm across officers; register screen lists entries and issues ("Medical bills to check").
- [ ] **Steps 2–5:** run, implement, run, commit `feat(medical): medical register without health details, duplicate bill check, Excel`.

### Task 11: README and end-to-end check

**Files:** Modify `README.md` ("Medical claims" section: CGHS only, what the app does and does not decide (M2), privacy (M5), the rate list and how to load it with `scripts/cghs-import.mjs`, TO CONFIRM items), `scripts/e2e-check.mjs`.
- [ ] **Step 1:** e2e: open `#/med`; with the empty committed list, check the notice; fill a claim (no codes), work it out (amount as claimed, flagged), download `.medbill`, open it in the Medical checker, decide the flags, pass, see it in the register, export Excel, and check the `.xlsx` and the `.medbill` file name do not contain the typed diagnosis marker; every Medical screen fits 360 px; the existing outside-request and console checks still pass.
- [ ] **Step 2: Run** `npm run check:e2e` — Expected: all PASS. **Step 3:** README; `npm test`, `npm run build` green. **Step 4: Commit** `docs: medical claims in the README; e2e medical run`.

### Task 12 (gated): Enter the official CGHS rate list

Only when the user supplies the official rate list (Excel or PDF) for the rates from 13.10.2025:
1. Prepare a sheet with columns `code, name, group, rate, wardAdjust, packageDays` (rate = Tier I, NABH, semi-private base).
2. Run `node scripts/cghs-import.mjs <file> cghs-2025-10-13 "MoHFW CGHS notification dt 03.10.2025" 2025-10-13` — Expected: report with 0 problems.
3. Spot-check 20 items picked at random against the official list (record them in `src/rules/medical/rateBookSpotCheck.test.ts` as code → rate pairs) and add 3 worked examples from past claims supplied by the user to `calculate.test.ts`.
4. `npm test`, `npm run build` (check the rate list is a separate chunk), `npm run check:e2e`. Commit `data(medical): CGHS rate list from 13.10.2025`.
**If not supplied, skip and say so.**

### Task 13 (gated): Medical PFMS entry sheet

Only with a saved copy of the PFMS medical claim page; same pattern as LTC Task 17. **Otherwise skip and say so.**

---

## Self-review notes
- Spec coverage: CGHS city, emergency / referral / OPD, rate list with tier, hospital and ward factors, ward entitlement by basic pay, room/ICU, package days, items outside packages, documents, advance, time limit, privacy (register, Excel, QR, file name, clear button), two-tier rule sets (CS (MA) explicitly out of scope), printout, checker, register, Excel, separate tab — Tasks 1–11; data entry and PFMS gated (12, 13).
- The worked numbers in Tasks 4, 5 and 8 all come from `testRateBook()` and `referralClaim()`: 2,700,000 + 63,000 + 60,000 + 300,000 + 125,050 = 3,248,050 paise → Rs 32,481.00.
