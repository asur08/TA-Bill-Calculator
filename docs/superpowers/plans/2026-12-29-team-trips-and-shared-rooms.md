# Team trips, shared hotel rooms, group tickets, team checks — implementation plan

Status: **plan only, no code changed.** Baseline: 616 tests (46 files) and 15 browser checks pass at commit `09c8df4`.

The request text was **cut off** after "3. A team link contains no name, pay level, basic …". I assume test 3 continues
"… pay, fare, class, ticket number, employee ID, advance or taxi", and that tests 4 and later exist but were not received.
Please send the rest; the plan below already covers every feature described.

## 1. What the code does today (and what that means for the design)

| Area | Today | Consequence |
|---|---|---|
| Claim format | `Claim.schemaVersion: 1`, `kind: 'tour'`; bill text is `TAB1:` + lz-string base64 of `{ v: 1, claim, printed }`, field names shortened through the append-only `KEYS` table. `migrateClaim()` exists but does nothing. `decodeBill` refuses `schemaVersion > 1` as "newer version". | Bump to `schemaVersion: 2`, give `migrateClaim` real work, keep `TAB1:`. New fields are optional, so a v1 claim is a valid v2 claim after `schemaVersion` is set. Append new names to `KEYS`. |
| Hotel rule | `hotelLines(claim, settings)`: one line per stay, nights × the officer's own limit (X-class city, bill rules, GST on top). Compares `stay.amountPaid` with the limit. | The room share replaces `amountPaid` before the existing rule runs. Nothing else in the rule changes. |
| Fares | `j.farePaid` is read in `fares.ts`, `mileage.ts` (bus between rail-connected places, hired taxi), `taForm.ts` (print), `pfmsSheet.ts`. | One helper `fareOf(journey)` returns the own fare or the group-ticket share. All those places call it. |
| Personal vs trip data | `officer`, `farePaid`, `travelClass`, `ticketNo`, `localTaxi`, `other.advance` are personal; journey times and hotel dates are trip facts. | Matches the split you described. A whitelist function builds the team link, so nothing personal can slip in. |
| Hash routing | `#/officer`, `#/result`, `#/pfms`, `#/checker`, `#/register`, `#/settings`. | Add `#/join/<data>`. The fragment never reaches the server. |
| Register | IndexedDB store `bills`, entries hold the whole `claim`. Overlap and "shares a day" checks run when a bill is passed. | No IndexedDB schema change. Entries are migrated when read. `teamId` is derived from the claim. |
| Checker | Loads one bill at a time (QR photo/camera or `.tabill`). | Add "open several bills" and a side-by-side team view. |
| Printout | The QR code was **removed on 17.12.2026 at the office's request**; the `.tabill` file carries the claim. | Your spec says "their own QR code". See decision D1. |

## 2. Decisions I need from you (my recommendation first)

- **D1 — QR code.** The office removed the QR code from the printout on 17.12. Recommended: keep it off by default and add a Settings switch "Print a QR code on the bill" (off by default). The code is restored from git history. The `.tabill` file always carries the team ID. Alternative: always print it.
- **D2 — Roommates without names.** The team link may hold no personal details, so it cannot hold names. Recommended: members are **seats 1 to N** (N = team size, 2 to 6). The first officer is seat 1, assigns each room to seats, and each member picks their seat when joining. Alternative: free-text first names inside the link (breaks your rule).
- **D3 — "Filled in automatically on the roommate's copy".** With no server, one officer's copy cannot change another's. Recommended: rooms are assigned in the shared trip (inside the link, with a revision number). Anyone who changes the shared trip creates a new link (revision +1). A member's copy that differs from the team trip is marked.
- **D4 — Hotel bill in the link.** Recommended: hotel dates, name, city, room charge, GST, bill number, adults on the bill and seats go in the link (room facts, not personal). Not in the link: bill attached, taxi, advance, fares, class, ticket number.
- **D5 — Two extras in the link.** Recommended: include the trip purpose and each flight's reporting time (trip facts). Headquarters stays out (each officer types their own).
- **D6 — Opening a link while a draft exists.** Recommended: ask "Replace your current claim?" and do nothing if they cancel. There is one draft slot.
- **D7 — Link size.** Recommended: a link when it is 2,000 characters or less; above that, a downloadable team file `.tabteam` (opened from the officer form).
- **D8 — WhatsApp.** The button must hand the link to WhatsApp, so the link text reaches WhatsApp's servers when the officer taps it (nothing is sent before that). Recommended: use the phone's share sheet when the browser has one, otherwise a `wa.me` link opened in a new tab. The link holds only trip facts.
- **D9 — Checker side by side.** Recommended: open several `.tabill` files at once (or scan one by one), grouped by team ID, plus the same view in the Register for bills already passed.
- **D10 — Rounding.** Shares are rounded to the nearest paise. Shares of one bill can differ from the bill by up to 1 paise per officer; the "more than 100%" check allows that.
- **D11 — Officers in a room.** 1 to 6 (a team has at most 6).
- **D12 — Group ticket numbers.** Fares are not in the link, so each member types the same ticket total and number of officers; the Checker warns if members of one team enter different totals or PNRs for the same journey.
- **D13 — Two existing test assertions must change.** `codec.test.ts` uses `schemaVersion: 2` as "a bill from a newer version", and `claimFactory.test.ts` expects new claims to be version 1. After the bump, "newer" means 3 and new claims are 2. These two constants are the only existing assertions that change, along with the rule-count numbers (31 → 35, in `rates.test.ts` and `RULES`). Everything else stays as is.

## 3. Data format (version 2)

```ts
Claim.schemaVersion: 2                      // was 1
Claim.team?: { id: string; size: number; seat: number; revision: number; base: TeamTrip }
Journey.groupTicket?: { total: Paise; officers: number }     // one ticket for several officers
HotelStay.billNo?: string
HotelStay.adultsOnBill?: number
HotelStay.roomOfficers?: number            // outside a team: officers in the room (default 1)
HotelStay.seats?: number[]                 // in a team: the seats in this room (length = officers)

TeamTrip = { v: 1; id; revision; size; purpose?;
  journeys: { id; from; to; mode; departure; arrival; reportingTime? }[];
  hotels:   { id; checkIn; checkOut; hotelName; city; amountPaid; gstPaid?; billNo?; adultsOnBill?; seats }[] }
```

- Journey and hotel `id`s come from the link, so they match across every member's claim (needed for "differs" marks and the Checker's side-by-side).
- `team.base` keeps the trip as shared or received, so differences can be worked out offline.
- Team link: `…/#/join/<lz-string compressToEncodedURIComponent of {TeamTrip}>`. Team file: `TTM1:` + the same text, saved as `.tabteam`.
- `KEYS` gets the new names appended; nothing is reordered.
- **Migration:** `migrateClaim(raw)`: version 1 → set `schemaVersion: 2` (new fields are optional); version above 2 → "newer version"; used by `decodeBill`, the saved draft, and register reads. The wire prefix `TAB1:` and payload `v: 1` stay, so old QR codes and `.tabill` files load, and the recalculated figures match.
- Engine version 1.2.0 → 1.3.0 (figures change only when the new fields are used).

## 4. Rules (pure functions, in `src/rules`)

1. `share.ts`: `splitShare(total, officers)` = nearest paise; `roomOfficers(stay)` = `seats.length` or `roomOfficers` or 1; `fareOf(journey)` = own fare or group-ticket share.
2. `hotel.ts`: the stay's `amountPaid` and `gstPaid` become the officer's share before the existing limit, bill and GST rules run. The reason text says "your share 1/2 of Rs 6,000.00". New rule id `HOTEL_SHARE`.
3. `fares.ts`, `mileage.ts`: use `fareOf`. A group-ticket share goes through the normal entitled-class check (`GROUP_TICKET` rule id in the reason).
4. `warnings.ts`: `HOTEL_ADULTS` when `adultsOnBill` exceeds the officers in the room: message starts "Bill shows more adults than officers sharing".
5. `validate.ts`: bill number text, adults 1 to 10, officers in room 1 to 6, seats distinct and within the team size, group ticket total ≥ 0 and officers 2 to 6.
6. `team.ts`: `teamTripOf(claim)` (the whitelist), `applyTeamTrip(trip, seat)` (new claim with the shared part and empty personal part), `teamDiffs(claim)` (changed, added or removed journeys and hotel stays against `team.base`), `newTeamId()` (random, from `crypto.getRandomValues`).
7. Register side (`src/register/roomChecks.ts`): per hotel bill (bill number + hotel name), warn when more officers claimed it than shared the room, or when the claimed shares add up to more than 100% of the bill.

New rule ids: `HOTEL_SHARE`, `HOTEL_ADULTS`, `GROUP_TICKET`, `TEAM_DIFF`.

## 5. Screens

- **Officer form:** a "This is a team trip" option (team size, my seat). "Share with team" makes the team ID, the link, a Copy button, a WhatsApp button and the `.tabteam` fallback. A joining member gets the shared journeys and hotel stays filled in and enters only their own data. Hotel rows gain bill number, adults on the bill and officers in the room (seat ticks in a team), and show "Your share: Rs X". Journeys gain "One ticket for the whole team" (total fare and officers on the ticket, showing the share). Rows that differ from the team trip show a "differs from team trip" badge.
- **Join:** `#/join/<data>` is read on load and on hash change, checked like any outside text (shape, size, whitelist), then the address is replaced with `#/officer` so a refresh does not apply it twice.
- **Printout:** "†" and the footnote "differs from team trip" on changed journey and hotel rows (item 5, item 9 and the annexure); the PNR on every journey; the hotel table shows the officer's share ("1/2 of bill HB-12"); team ID and seat in the annexure header. QR code only if D1 says so.
- **Checker:** open several bills; group by team ID; a table with the shared journeys and hotels as rows and the officers as columns (name, level, dates, class, allowed amounts); cells that differ from the team trip or from the others are highlighted; added or removed items are listed. Hotel-bill sharing issues join the "Check before passing" list.
- **Register:** the warnings above in the Notes column, a group-by-team view, and the same side-by-side table.
- **Excel:** `Team ID` and `Seat` on the Register sheet; `Room share` on the Lines sheet (for example "1/2 of bill HB-12, Rs 6,000.00").
- **PFMS sheet:** the hotel line already uses the allowed share; the "was paid" note and the fare lines use the share and `fareOf`.

## 6. Tests (written first, all existing tests kept)

Your tests: **(1)** Level 7 and Level 9 share Rs 3,000 a night for 2 nights: each share Rs 1,500 a night; Level 7 gets 937.50 a night (1,875); Level 9 gets 1,500 a night (3,000). **(2)** Three officers share a Rs 2,400 room: 800 each, then capped at each own limit (Level 7: 800; a Level 5 officer: 562.50). **(3)** The team link contains no name, pay level, basic pay, fare, class, ticket number, employee ID, advance or taxi: checked on the decoded text and on the raw link, with a fully filled claim as input.

Also: migration (a stored v1 `.tabill` text, a v1 draft, a v1 register entry all load and recalculate to the same figures and "No differences"); link round trip, size fallback, tampered or damaged link, link with extra fields (dropped), team ID is random; a member's copy changed on one journey is marked on screen and on the printout; adults more than officers warns; group ticket split with the class check, and the PNR printed on every member's bill; register warnings (extra claimant, shares above 100%, rounding tolerance); Excel columns; Checker grouping and highlights; a two-browser end-to-end run (officer A shares, officer B opens the link, edits one arrival, both bills reach the Checker) with the existing "nothing leaves the app" check.

## 7. Build order

1. Fixtures: add a stored v1 bill and a `v1Claim()` for migration tests. Baseline run.
2. Version 2 and migration (test first), then the two constant edits from D13.
3. `share.ts` and the hotel share rule, adults warning, validation (tests 1 and 2).
4. Group tickets and `fareOf`.
5. Team model: whitelist, link and file codec, privacy test (test 3), size fallback, random ID.
6. `teamDiffs`, print marks, PNR on the bill.
7. Officer form, join route and share panel.
8. Register checks and the Excel columns.
9. Checker multi-open and team comparison; Register group view.
10. PFMS sheet touch-ups, README, plan notes, browser checks, final review.

After every step the whole suite must be green. I commit after each green step. Nothing is pushed or deployed until you say so.

## 8. Risks

- No sync is possible without a backend: copies only meet in the Checker, and only through files.
- Long links can be cut by some chat apps; the 2,000-character limit and the file fallback cover this.
- One draft slot: opening a link replaces it after a confirmation (D6).
- A dishonest first officer could put a wrong hotel amount in the link. Each member checks it against the hotel bill they hold, and the Checker compares all members' bills.
