# TA Bill Calculator — Stage 1 spec (as agreed with the office)

Source: the brief given on 16.12.2026. Copied here so the plan travels with it.

Build "TA Bill Calculator", Stage 1, for a central government office
(CBIC, Kochi). Officers use it to work out tour TA bills, and the
accounts section uses it to check them. The design is already agreed.

## What to build
A static web app with no login, no backend and no database.
- All calculation runs in the browser. Nothing is sent anywhere. No
  analytics and no third-party calls at runtime.
- Use React, TypeScript and Vite, with Vitest for tests.
- Keep the rules engine as pure TypeScript functions in their own
  folder (src/rules), separate from the screens.
- It must work on a phone and print cleanly on A4.

## Screens
1. **Officer form.** Fields: name, designation, employee ID, pay level
   (1 to 18), basic pay and headquarters.
   For each journey: from, to, mode, class travelled, scheduled
   departure date and time, scheduled arrival date and time, fare paid,
   ticket or PNR number and booking agent (for air).
   Hotel stays: dates, amount paid, hotel name, city, and whether a
   bill is attached.
   Local taxi per day: amount and vehicle number.
   Other items: whether free meals and stay were provided, any advance
   taken, whether leave was combined with the tour, and whether the
   officer is on training.
2. **Result and print.** Each line shows the amount claimed, the amount
   allowed and the reason, in plain words. Add a checklist of documents
   to attach, and warnings.
   Put the printable bill in one separate component, so it can be
   replaced later with the office's official form.
   The printout carries a QR code holding the whole claim, compressed
   (lz-string, base64). If the claim is too big for one QR code, also
   offer a downloadable .tabill file.
3. **Checker screen** for the accounts section. It loads a claim by
   scanning the QR code with the camera, or by opening the .tabill
   file. It recalculates the claim and shows any difference from the
   printed figures.
   Add a "Pass bill" button that saves the claim to a register in this
   browser (IndexedDB). The register warns if the same officer has
   overlapping dates in another bill.
   Export the register to Excel with SheetJS.

## Rules (CCS TA rules, DoE OM 19030/1/2017-E.IV of 13.07.2017)
Keep every rate in one file, src/rules/rates.ts, with effective dates.
Never hard-code a rate anywhere else.
The 2017 base figures rise by 25% from 01.01.2024, when DA reached 50%.
Model this as a multiplier with an effective date, so the next rise
(when DA reaches 100%) or new 8th Pay Commission rates can be added
without touching old bills.

**Travel class on tour**
- Level 14 and above: business or club class air; 1AC train.
- Levels 12 to 13: economy air; 1AC train.
- Levels 6 to 11: economy air; 2AC train.
- Level 5 and below: no air; First class, 3AC or AC chair car.

**Daily allowance base figures (2017)** as hotel / local taxi / food,
in rupees per day:
- Level 14 and above: 7500 / AC taxi at actual cost / 1200
- Levels 12 to 13: 4500 / AC taxi up to 50 km a day / 1000
- Levels 9 to 11: 2250 / 338 / 900
- Levels 6 to 8: 750 / 225 / 800
- Level 5 and below: 450 / 113 / 500
From 01.01.2024, multiply each by 1.25. That gives 2812.50, 422.50 and
1125 for Levels 9 to 11.

**Food** is a lump sum and needs no bills. Count each calendar day
separately, from midnight to midnight. Hours away are worked out from
the scheduled departure and scheduled arrival times.
- Under 6 hours: 30%.
- 6 to 12 hours: 70%. Exactly 6 or exactly 12 hours falls in this slab.
- Over 12 hours: 100%.

**Hotel** is the amount paid, up to the daily limit. Level 8 and below
may self-certify; Level 9 and above need bills.
For X-class cities, Level 8 and below get a base limit of Rs 1000, with
bills only. Keep this behind a setting marked "TO CONFIRM", both for
whether the 25% rise applies and for the list of cities.

**Free meals and stay:** no food and no hotel amount. Local travel
actually spent can still be claimed.

**Road mileage**, where the state has no notified rate: own car or
taxi Rs 24 per km, and auto or own two-wheeler Rs 12 per km, each times
the multiplier.

**Fares:**
- Class lower than entitled: pay the actual fare.
- Class higher than entitled: pay the entitled class fare. The officer
  enters that fare and attaches a screenshot from the railway website.
- Level 5 or below flying: ask whether the competent authority allowed
  the flight in advance. If yes, pay the actual fare. If no, flag it
  for the sanctioning authority and show both the air fare and the
  entitled train fare.
- Air tickets not booked through Balmer Lawrie, Ashok Travels or IRCTC:
  flag for decision.

**Warnings:**
- Claim submitted more than 60 days after the journey ended.
- Advance taken: the adjustment bill is due within 15 days of return.
- Boarding passes missing for air journeys.
- Overlapping dates within the claim.
- Leave combined with the tour: flag for manual decision.

**Rounding:** keep paise in each line, and round the final total to
the nearest rupee. Make this a setting.

## Tests that must pass
1. Level 7 officer. Leaves 18.01.2026 at 14:00 by 2AC, returns
   20.01.2026, arriving 10:00. Hotel Rs 1200 a night for 2 nights. Taxi
   Rs 300 a day for 3 days.
   Expected: food 700 + 1000 + 700 = 2400; hotel 937.50 x 2 = 1875;
   taxi 281.25 x 3 = 843.75. DA total 5118.75, rounded to 5119
   (fares extra).
2. Level 5 officer flies for Rs 6000 without permission; the 3AC fare
   is Rs 2500. Expected: the claim is flagged and shows both figures.
   If the authority restricts it, Rs 2500 is allowed.
3. A same-day trip of 4 hours gets 30% food. A trip of exactly 12 hours
   in one day gets 70%.
4. Free meals and stay provided: food and hotel are 0, and taxi is
   still allowed.
5. The same claim gives identical results on the officer screen and
   the checker screen.

## Not in this stage
Transfer, training and LTC (Stage 4), PFMS e-bill output, hosting and
deployment. Design the claim data so these can be added later.

Each reason shown on screen should name the rule it applies, so the
checker can verify it.
