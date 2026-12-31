# Claims Calculator (TA, LTC and Medical)

Formerly "TA Bill Calculator". The web address stays https://asur08.github.io/TA-Bill-Calculator/ so saved links keep working.

**Directorate or Commissionerate.** The officer details start with a "Formation" choice. It only changes the designation
list: Directorate (Additional Director General … Intelligence Officer) or Commissionerate (Principal Chief Commissioner,
Level 17 … Inspector, Level 7); the staff below are the same in both. Picking a designation fills its usual pay level.
The browser remembers the choice for all three tabs; it is not stored in claims, so bill files and registers are unchanged.

Works out **tour TA bills** under the CCS TA rules (DoE OM 19030/1/2017-E.IV dt 13.07.2017) for officers, and lets the
accounts section **check and pass** them. Built for CBIC, Kochi.

It is a **static web app**: no login, no backend, no database server. Everything is worked out in the browser and
**nothing is sent anywhere** (no analytics, no outside calls). Bills passed by the accounts section are kept in the
browser's own storage (IndexedDB) on that computer.

## The three screens

1. **Officer form → Result → Print.** The officer fills in the journeys, hotel stays, local taxi and other items. Every
   line of the result shows the amount claimed, the amount allowed and the reason, naming the rule it applies (with the
   OM paragraph). Warnings and a list of documents to attach come with it. The printout is the office's own form,
   "दौरे के लिए यात्रा भत्ता बिल / Travelling Allowance Bill for Tour", in Hindi and English: Part A (items 1 to 12),
   Part B filled in with the worked-out figures, and the certificates page. After it comes an annexure: a **summary**
   (travel by air, rail and road; food, accommodation and local taxi; totals, claimed and allowed), then each amount
   line by line with its reason and rule, and the documents to attach. Warnings are shown on screen only, not printed.
   The printout has no QR code unless the office switches one on in Settings ("Print a QR code on the bill"), and no browser header or footer: only the page number, at the bottom right (the page
   has no top or bottom margin, so the browser has no room for its date, title and web address). (Checked in Chrome's own print engine: the earlier 12 mm margins printed the date, title and web address; the current
   page setup prints none. A browser tab left open from before the change keeps the old page: reload it.) **Start new claim**
   erases everything in the form, the officer's details too. The **PFMS sheet** screen follows the PFMS e-Claim form "RPR-14 TA - Tour" (Claimant Details, Claim Details, Journey
   Details, Date Of Absence, Daily Allowance On Tour, the document checklist, Certifications, the five document rows),
   in that form's order and words, so the officer enters instead of re-working. Values are plain text: click one to select
   it, then Ctrl+C and Ctrl+V into PFMS (there are no Copy buttons). It shows the amounts the calculator *allows*, which
   checklist boxes to tick, a description and file name for each of the five PDF rows (25 characters at most), and the totals
   to compare with PFMS. Certifications are listed for the officer to tick; the app never ticks them. Nothing is sent to
   PFMS: it needs a login and a signature, and offers no public upload or API for travel claims. The parts of the form
   come from a saved copy of the real PFMS page; the rows PFMS shows after a Yes/No answer is Yes (journeys, hotel,
   camp station, food) were not on that copy and follow a published guide, so they may differ a little.
   **Download PDF** keeps a digital copy:
   it opens the print window with the file already named "TA Bill - <officer> - <first day of tour>"; choose "Save as
   PDF" as the printer (Chrome remembers it). Download the `.tabill` file and give it to the accounts section with the
   printed bill.
2. **Checker** (accounts section). Open the `.tabill` file (bills printed before 16.12.2026 carry a QR code, which can still be scanned with the camera or a photo). The bill is
   worked out again and compared with the printed figures. Flagged items (see below) get a decision here. **Pass bill**
   saves it in the register.
3. **Register.** Bills passed on this computer, newest first, with a warning when the same officer has another bill with
   overlapping dates. **Export to Excel** writes a workbook with a "Register" sheet and a "Lines" sheet.

## Team trips, shared rooms and team tickets

- **Team trip (2 to 6 officers).** One officer ticks "This is a team trip" (the app makes a random team ID such as
  `T-7KQ2-M9XD`), enters the journeys and hotel rooms once, ticks who was in each room (Officer 1, 2 …), and taps
  **Share with team**: a link with **Copy link** and **Send on WhatsApp** buttons. The trip rides in the part of the
  address after `#`, which browsers never send to any server. The link holds only the journeys (places, dates and
  times), the rooms (dates, hotel, bill number, amounts, adults, who was in it) and the purpose: **no name, designation,
  employee ID, pay, fare, class, ticket number, taxi or advance** (tested). There is no team file: a long trip is
  simply a longer link. The form has a "How a team trip works" box with the six steps in plain words.
- **Joining.** Opening the link asks "Which officer are you?" (and, if a claim is already in the form, whether to replace
  it; the officer details are kept). The journeys and the officer's own rooms are filled in; the officer adds their own
  details, class, fare, ticket number, taxi and advance. Anything changed from the team trip is marked "differs from team
  trip" on the form, as an info warning, and on the printout (with † and a footnote). Each officer prints their own bill;
  the `.tabill` file (and the QR code, when switched on) carries the team ID and the officer's number. Nothing syncs
  between phones: if the trip changes, share it again.
- **Shared room.** Each stay can carry the hotel bill number, the adults on the bill and the officers sharing (a number,
  or the ticks in a team trip). Each officer claims bill ÷ officers (to the paise, GST too), and that share then meets
  the officer's own limit: Level 7 and Level 9 sharing Rs 3,000 a night get Rs 937.50 and Rs 1,500 a night. A bill showing
  more adults than officers sharing is warned ("Bill shows more adults than officers sharing").
- **One ticket for the team.** "One ticket for the whole team" on a journey: enter the ticket's total and the officers on
  it; each officer's fare is the equal share, which still goes through the entitled-class check. The PNR prints on every
  journey of every member's bill.
- **Checker and Register.** "Compare a team's bills" opens several `.tabill` files at once and shows each team side by
  side, one column per officer, with cells that differ from the team trip highlighted, and warns about one officer number
  on two bills, different team tickets for the same journey, and rooms claimed beyond their officers. The Register shows
  passed team bills the same way, and warns when one hotel bill is claimed by more officers than shared the room, or when
  the claimed shares add up to more than the bill. Excel gets **Team ID** and **Seat** columns (Register sheet) and
  **Room share** (Lines sheet).
- **Old bills.** The claim format is now version 2. Bills, QR codes, drafts and register entries made with version 1 are
  upgraded when opened and work out to the same figures.

Food is paid for each calendar day the officer is away from headquarters. A stay away ends when a journey arrives back at
headquarters, so if one claim holds two separate tours, the days at home between them get no food.

**Designation and pay:** Designation is a drop-down of the office list (Additional Director General down to
Multi-Tasking Staff), or "Other" to type one. Picking a designation fills its usual pay level; basic pay is then picked
from the pay steps of that level in the 7th CPC pay matrix (`PAY_MATRIX` in `rates.ts`: each step is 3% more than the one
before, rounded to the nearest hundred). Senior Intelligence Officer and Additional Assistant Director (its old name)
fill Level 8; senior officers change it to 9. Every level on the list was confirmed by the office. The level and
basic pay can always be changed by hand.

**Headquarters spelling:** a stay away ends when a journey arrives at headquarters, written the same way (case, spaces
and punctuation are ignored, so "kochi." is "Kochi"). From and To suggest headquarters and places already typed, and a
place that looks like headquarters but is written differently ("Kochi city", "Cochin") gets a note under the box and a
warning on the bill when it matters: at the start or end of the claim, or before a stay of 6 hours or more.

**Department vehicle:** choosing "Road → Department vehicle" for a journey pays nothing for that journey (no fare, no
mileage, whatever is typed in). Daily allowance for the time away is not affected. The Employee ID is optional; without
it the register tells officers apart by name.

**Flights** (SR 71 note 1): time away starts at the *reporting time* printed on the ticket, not at take-off, and ends at
the scheduled landing (the actual landing if the flight was more than 15 minutes late — the officer enters that time).
The ride to the airport before the flight and home after it are not counted as time away (their fares are still paid).
Trains and buses are unchanged: time away counts from the first departure entered.

**Local journeys** (SR 71 note 3; DoE letter No. 904302/2018-E.IV dt 12.09.2018) are marked **leg by leg**, so one claim
can hold local journeys and outstation tours together. On a road journey inside the city or town limits of the office
(for example, office at Kaloor and duty at Aluva) the officer ticks "Local journey" and enters the distance from the
office to the duty place; a local trip has two legs (going and coming back), so both are ticked. Beyond 8 km: food at
half the tour rate (15%, 35% or 50%), no hotel for those nights, local taxi as usual, and own-vehicle km paid up to the
office-to-duty-place distance (SR 46 note 11). Within 8 km: no daily allowance, no mileage for an own vehicle; a hired
taxi, auto or bus is paid the fare. A stay away counts as local only if *every* journey in it is ticked; a local leg
inside a longer tour is part of the tour. When a local trip and an outstation trip fall on the same calendar day, each
is paid by its own rule and the two are added up, but never to more than one full day's food. Headquarters must be
written the same way on the journeys that come back to it (for example "Kochi"), because that is how the app knows
one stay away has ended and the next has begun.

**Department vehicle:** choosing "Road → Department vehicle" for a journey pays nothing for that journey (no fare, no
mileage, whatever is typed in). Daily allowance for the time away is not affected. The Employee ID is optional; without
it the register tells officers apart by name.

**Flights** (SR 71 note 1): time away starts at the *reporting time* printed on the ticket, not at take-off, and ends at
the scheduled landing (the actual landing if the flight was more than 15 minutes late — the officer enters that time).
The ride to the airport before the flight and home after it are not counted as time away (their fares are still paid).
Trains and buses are unchanged: time away counts from the first departure entered.

**Local journeys** (SR 71 note 3; DoE letter No. 904302/2018-E.IV dt 12.09.2018): when the duty place is inside the
city or town limits of the office (for example, office at Kaloor and duty at Aluva), the officer ticks "Local journey"
and enters the distance from the office. Beyond 8 km: food at half the tour rate (15%, 35% or 50%), no hotel, local
taxi as usual, and own-vehicle km paid up to the office-to-duty-place distance (SR 46 note 11). Within 8 km: no daily
allowance, no mileage for an own vehicle; a hired taxi or auto is paid the fare.

Flagged items need a decision and count at the *lower* figure until decided (the bill is marked "Provisional"):
a Level 5 or below officer who flew without prior permission (air fare or entitled train fare), and an air ticket not
booked through Balmer Lawrie, Ashok Travels or IRCTC.
A Level 5 or below flight that *was* allowed in advance is paid in full in economy; business or club class is paid at
the economy fare the officer enters.

## LTC claims (the LTC tab)

The app has three tabs at the top: **TA bill**, **LTC** and **Medical**. The TA bill tab is the app as before; the
other tabs do not change it. Each tab keeps its own form, its own file type and its own register, so an LTC bill can
never be mixed up with a TA bill (the TA checker says "This is an LTC bill, not a TA bill. Open it in the LTC tab.").

**What the LTC tab does.** The officer fills in the LTC details (home town or anywhere in India, the leave dates), the
LTCs already used in this block, who travelled, and each ticket. The app then:
- pays each ticket up to the fare of the class the officer may use on LTC (Levels 6 to 8 may not fly on LTC, except on
  the special North East, J&K, Ladakh and Andaman & Nicobar sectors until 25.09.2028: they get the train fare they enter);
- pays own car or taxi up to the bus or train fare entered;
- works out leave encashed with LTC: (basic pay + DA) ÷ 30 × 10 days, up to 60 days in a career;
- shows the four-year block (2026–2029 and so on) and its half, and asks the office to decide when the declared LTCs
  already used leave none for this one, or when a family member may not count (a parent or sister not dependent, a
  brother who is not a minor, a third child);
- warns about late claims (30 days with an advance, 90 without), an advance drawn long before the journey, a journey
  outside the leave, an air ticket not bought from the airline or an authorised agent, and a home town LTC that never
  reaches the home town.

The total is always rounded to the rupee. The bill prints on A4 in a standard Government of India layout with the five
usual certificates (to be matched to the office's own form). The officer downloads an **.ltcbill** file; the accounts
section opens it on the LTC Checker, decides any flagged item, and passes it into the **LTC register**, which warns
about two home town LTCs in the same half of a block, two anywhere-in-India LTCs in a block, and leave encashed beyond
60 days, and exports to Excel.

**What it cannot know.** The app cannot see the service book. The LTCs already used and the leave already encashed are
what the officer declares; the office checks them.

**To confirm.** The class table, block years, number of LTCs, family rules, time limits and the DA table are in
`src/rules/ltc/ltcRates.ts`, each with its source. Most come from secondary sources and are marked to confirm against
the official orders. The DA table stops at 58% from 01.07.2025: for a later date the bill asks the office to check the
DA.

**Storage.** The LTC form is saved in the browser under its own key (`ltc.draft`) and the LTC register in its own
database (`ltc-register`). Nothing is sent anywhere.

## Medical claims (the Medical tab)

For CGHS card holders and CS(MA). Works like the LTC tab: its own form, draft, checker and register, apart from TA and LTC.
The claim holds the patient's relationship only: no patient name and no illness.

**Rates.** The CGHS rate lists (OM dt 03.10.2025, in force from 13.10.2025) are in `src/data/cghs-rates.json`, made from
the CSV files in `data/cghs-raw/`. Tier II (Kochi, Thiruvananthapuram) is loaded. To add Tier I or Tier III, put its
nine CSV files (3 hospital types × 3 wards) in `data/cghs-raw/`, add its cities to `src/data/cghs-cities.json`, and run:

```bash
npm run import:cghs
```

The import reads the tier, hospital type and ward from the columns (not the file names). It stops and writes nothing if
a code is missing from a file, appears twice, or is named differently in two files. A new rate list is added with
`npm run import:cghs -- --from YYYY-MM-DD`; older lists are kept, and each claim keeps the date of the list it used.
A tier is offered only when all nine files are loaded.

**How a line is worked out.** Allowed = the lower of the bill and the CGHS rate × quantity, at the entitled ward's rate
(basic pay up to Rs 36,500 general, up to Rs 50,500 semi-private, above that private; OM dt 28.10.2022). A lower ward
stayed in gets the lower rate. Same sitting: 100%, 50%, 25%, highest rate first. Other side: 50%. Within an earlier
package period: 75%. Hospital not on the CGHS list (emergency): the NABH rate of the city if the hospital is NABH-accredited,
otherwise the NON NABH rate. CS(MA): the rates of the
nearest CGHS city. "Unlisted" and GST-note codes, medicines, implants and other free entries go to the checker, and
the total says "plus N items pending".

**TO CONFIRM** (marked in `src/rules/medical/settings.ts`): government hospitals paid as billed; days beyond the
package period; ward charges (WC001) during a package; ICU codes CC001/CC007 including room rent; package lengths
chosen from the code's speciality and name; the time limit, approval limits and rounding.

## On the web

The app is published with GitHub Pages at **https://asur08.github.io/TA-Bill-Calculator/**. Every change to `main` is
tested and published by [`.github/workflows/pages.yml`](.github/workflows/pages.yml); if any test fails, nothing is
published and the last good version stays up. It is still only static files: no login, no server, nothing sent anywhere.
Each computer keeps its own draft, settings and register (in the browser), so the register is per computer.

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
every screen fits a 360 px phone, the bill prints on A4 as the 5-page office form plus an annexure with no QR code, the downloaded `.tabill` file is read back by the checker,
and passing, keeping and exporting a bill works. It also runs a team trip in two separate browsers: officer A shares a
link (checked to hold nothing personal), officer B opens it, changes one arrival, and both bills open side by side in the
checker with that change highlighted. Pictures and the PDF go to `artifacts/`. Playwright is not a project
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

## The printed form

The whole printout is one component, [`src/ui/print/PrintableBill.tsx`](src/ui/print/PrintableBill.tsx) (and its
`print.css`). The office form itself is [`TaBillForm.tsx`](src/ui/print/TaBillForm.tsx); every figure on it comes from
[`taForm.ts`](src/ui/print/taForm.ts), which turns a claim and its result into the form's items. Items the app cannot
know (exchange voucher, mail or express train, return tickets, R.H./C.L., the expenditure head, voucher numbers) are
left as dotted lines to fill in by hand. Hindi text uses the computer's own Devanagari font (Nirmala UI or Mangal on
Windows, Noto on phones).

## How it is built

- React + TypeScript + Vite; Vitest for tests.
- `src/rules/` — the rules engine: **pure TypeScript functions**, no React, no browser. `calculateClaim(claim, settings)`
  is the one entry point. All amounts are whole paise; lines keep paise and only the final total is rounded (a setting).
- `src/codec/` — the claim as text: `lz-string` (base64) for the QR code and the `.tabill` file, with a size check and
  the comparison with printed figures. A QR code that is damaged, or made by a newer version, gives a clear message.
- `src/register/` — IndexedDB register, the overlap check, the shared hotel bill checks, the team comparison, and the
  Excel export (SheetJS).
- `src/rules/share.ts`, `src/rules/team.ts` — shares of a room or a team ticket, and the team trip (what goes in the link,
  a member's copy, what differs). `src/codec/teamLink.ts` — the team link, checked field by field.
- `src/ui/` — the screens. They only call the engine; they never work out amounts. The officer's result and the checker's
  result are the same component, so they cannot show different figures.
- `build/csp.ts` — the content security policy added to the built page: it may only use files from its own address.

The claim data carries `schemaVersion` and `kind: 'tour'` so transfer, training and LTC (Stage 4) can be added later.

## Not in Stage 1

Transfer, training and LTC (Stage 4), direct posting into PFMS (not possible without PFMS permission), hosting and deployment. Sea or steamer travel, the allowance
for journeys on foot and international travel are not covered either. Earlier higher entitlements that the 2017 revision
would lower (OM para 4) are not applied; the printout says so.
