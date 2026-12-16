# TA Bill Calculator — Stage 1

Works out **tour TA bills** under the CCS TA rules (DoE OM 19030/1/2017-E.IV dt 13.07.2017) for officers, and lets the
accounts section **check and pass** them. Built for CBIC, Kochi.

It is a **static web app**: no login, no backend, no database server. Everything is worked out in the browser and
**nothing is sent anywhere** (no analytics, no outside calls). Bills passed by the accounts section are kept in the
browser's own storage (IndexedDB) on that computer.

## The three screens

1. **Officer form → Result → Print.** The officer fills in the journeys, hotel stays, local taxi and other items. Every
   line of the result shows the amount claimed, the amount allowed and the reason, naming the rule it applies (with the
   OM paragraph). Warnings and a list of documents to attach come with it. The printout carries a QR code with the whole
   claim. If the claim is too big for one QR code, download the `.tabill` file and submit it with the printed bill.
2. **Checker** (accounts section). Scan the QR code with the camera or a photo, or open the `.tabill` file. The bill is
   worked out again and compared with the printed figures. Flagged items (see below) get a decision here. **Pass bill**
   saves it in the register.
3. **Register.** Bills passed on this computer, newest first, with a warning when the same officer has another bill with
   overlapping dates. **Export to Excel** writes a workbook with a "Register" sheet and a "Lines" sheet.

Food is paid for each calendar day the officer is away from headquarters. A stay away ends when a journey arrives back at
headquarters, so if one claim holds two separate tours, the days at home between them get no food.

Flagged items need a decision and count at the *lower* figure until decided (the bill is marked "Provisional"):
a Level 5 or below officer who flew without prior permission (air fare or entitled train fare), and an air ticket not
booked through Balmer Lawrie, Ashok Travels or IRCTC.
A Level 5 or below flight that *was* allowed in advance is paid in full in economy; business or club class is paid at
the economy fare the officer enters.

## Running it

Developed and tested on Node.js 22.

```bash
npm install
npm run dev          # development server
npm test             # all tests (rules, screens, register, QR)
npm run build        # the finished static site is written to dist/
npm run preview      # look at the built site
npm run check:e2e    # builds, then checks the real built app in a browser (see below)
```

`dist/` is plain files and can be put on any web server. (Hosting is not part of Stage 1.)

**Camera:** the live camera scanner only works when the page is opened over `https://` or on `localhost`; browsers block
cameras on plain `http://` pages. "Scan from a photo" and "Open a .tabill file" work everywhere.

### `npm run check:e2e`

Starts the built site, drives it in Chromium through Playwright and checks: no request leaves the app, no console
errors, the security policy is in the page, spec test 1 typed through the real form gives Rs 5,118.75 / Rs 5,119.00,
every screen fits a 360 px phone, the bill prints on A4 in 1–2 pages, the printed QR code is read back by the checker,
and passing, keeping and exporting a bill works. Pictures and the PDF go to `artifacts/`. Playwright is not a project
dependency; if it is not found, set `PLAYWRIGHT_PATH` to its folder.

## Where the rates live

**Every rate is in one file: [`src/rules/rates.ts`](src/rules/rates.ts)**, each with an effective date, and nothing else
in `src` may hard-code a rupee figure (a test, `src/rules/ratesOnlyHere.test.ts`, fails if one appears).

- The 2017 base figures are in `RATE_SCHEDULES` (hotel, taxi, food for each pay-level band, and road mileage).
- The 25% rise from 01.01.2024 is a **multiplier with an effective date** in that schedule's `multipliers` list.
- **When DA reaches 100%** (the next rise): add a row to `multipliers`, for example
  `{ from: '2028-01-01', factor: 1.5, note: 'DA reached 100%' }`, and update `RATES_VERSION`.
- **New pay-commission rates (8th CPC):** add a second `RateSchedule` with a later `effectiveFrom`, its own bands and
  multipliers, and update `RATES_VERSION`. Dates before it keep using the old schedule.
- Old bills never change: a passed bill in the register keeps the lines and the rates version it was passed with.
- Travel class by pay level (`TRAVEL_ENTITLEMENTS`), the authorised air agents and the X-class settings are in the same file.

Each rule's source and OM paragraph is in [`src/rules/ruleRefs.ts`](src/rules/ruleRefs.ts). Rules that come from the
office's instructions and are not in the 2017 OM say "office brief — not in this OM" there: the 60-day limit for
claims, the 15-day advance adjustment, the air agent list and the permission needed for a Level 5 officer to fly.

## Marked TO CONFIRM

These are decisions the OM does not settle. They are settings (Settings screen) so the office can change them
without touching code, and each bill records the settings it was worked out with:

- **X-class cities hotel limit** (Level 8 and below, Rs 1,000 a day, bills only): whether the 25% rise applies to it
  (default: no), and the list of X-class cities (the OM does not list them).
- **GST on hotel bills**: whether GST is allowed on top of the hotel ceiling (default: yes). This comes from a later
  order (DoE OM 19030/2/2017-E.IV dt 29.06.2018) that could not be read in the original.

Other choices made where the brief and OM were silent are listed in the plan, under "Decisions I made where the spec is
silent" (`docs/superpowers/plans/2026-12-16-ta-bill-calculator-stage1.md`).

## Replacing the printed bill with the office's official form

The whole printout is one component, [`src/ui/print/PrintableBill.tsx`](src/ui/print/PrintableBill.tsx) (and its
`print.css`). It takes plain props — `claim`, `result`, `qrText` (or `null` when the claim is too big for a QR code) and
`fileName` — and nothing else depends on how it looks. Replace it with the official layout and keep those props; show the
QR code with `<QrBlock text={qrText} />`.

## How it is built

- React + TypeScript + Vite; Vitest for tests.
- `src/rules/` — the rules engine: **pure TypeScript functions**, no React, no browser. `calculateClaim(claim, settings)`
  is the one entry point. All amounts are whole paise; lines keep paise and only the final total is rounded (a setting).
- `src/codec/` — the claim as text: `lz-string` (base64) for the QR code and the `.tabill` file, with a size check and
  the comparison with printed figures. A QR code that is damaged, or made by a newer version, gives a clear message.
- `src/register/` — IndexedDB register, the overlap check, and the Excel export (SheetJS).
- `src/ui/` — the screens. They only call the engine; they never work out amounts. The officer's result and the checker's
  result are the same component, so they cannot show different figures.
- `build/csp.ts` — the content security policy added to the built page: it may only use files from its own address.

The claim data carries `schemaVersion` and `kind: 'tour'` so transfer, training and LTC (Stage 4) can be added later.

## Not in Stage 1

Transfer, training and LTC (Stage 4), PFMS e-bill output, hosting and deployment. Sea or steamer travel, the allowance
for journeys on foot and international travel are not covered either. Earlier higher entitlements that the 2017 revision
would lower (OM para 4) are not applied; the printout says so.
