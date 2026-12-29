# LTC and medical claims: scoping plan (draft for discussion)

Status: **draft, not approved.** No code has been written. Rule items marked **(verify)** come from searches of
secondary sources (staff news sites, other departments' circulars) and must be checked against the official DoPT /
MoHFW orders before they go into `rates.ts`, exactly as was done for the TA rules.

The app today handles one kind of claim: a **tour** (TA bill). The claim already carries `kind: 'tour'`, put there so
other kinds could be added. This plan adds two:

| | LTC (Leave Travel Concession) | Medical reimbursement |
|---|---|---|
| What is paid | Train/air/bus fare for the officer and family to the home town or anywhere in India, plus leave encashment | Hospital, doctor, test and medicine bills |
| Closest to TA? | Yes, very: journeys, fares, class by pay level | No: a different world (rate lists, packages, wards) |
| Data size | Small (a table of classes, DA rates) | Large (CGHS rate list: about 2,000 procedures, by city type and hospital type) |
| Main difficulty | Remembering what the officer used before (block years, encashment days) | Matching each bill line to a CGHS rate, and keeping health details private |
| Suggested order | **First** | Second |

---

## Part 1 — LTC

### 1.1 The rules (CCS (LTC) Rules, 1988 and DoPT orders)

**Who can travel (family)**
- The officer, spouse, up to two surviving children (wholly dependent), and dependent parents / step-parents,
  unmarried or widowed sisters and minor brothers living with the officer, whose own income is within the limit
  (Rs 9,000 a month plus DA on it at the time of the claim) **(verify the current limit)**.
- If both husband and wife are government servants, each family member can be claimed by one of them only, per block.

**Block years**
- LTC runs in **four-year blocks**: the current block is **2026–2029** **(verify)**.
- In each four-year block: **either** home town twice (once in each two-year half: 2026–27 and 2028–29) **or**
  home town once **plus** "anywhere in India" once.
- **Fresh recruits**, for their first two blocks after joining: home town three times plus anywhere in India once
  (in place of one home town visit).
- **Carry-over:** an LTC not used in a block can be used in the first year of the next block.
- **Special dispensation (North East, J&K, Ladakh, Andaman & Nicobar):** a home town LTC may be converted to
  travel to these places, with air travel allowed even for officers not entitled to fly, on set sectors, economy
  class. Reported as extended to **25.09.2028** (DoPT order of September 2026, F.No. 31011/15/2022-Estt.A-IV)
  **(verify — the official order could not be opened)**.

**Class of travel (by pay level)** — LTC differs from TA here:
| Pay level | Air | Train |
|---|---|---|
| 14 and above | Business / club | AC first |
| 12 and 13 | Economy | AC first |
| 9 to 11 | Economy | AC 2-tier |
| 6 to 8 | **Not by air for LTC** (TA only; DoPT clarification 18.01.2018) | AC 2-tier |
| 5 and below | No | AC 3-tier / AC chair car **(verify)** |

- **Air:** economy fare of any airline, booked directly with the airline or through authorised agents
  (Balmer Lawrie, Ashok Travels, IRCTC) or the GeM / government portal **(verify the current booking channels in the DoPT FAQ of 01.07.2025)**.
  The fare is reimbursed up to the entitled class. A rate ceiling (formerly "LTC-80" fare) may apply **(verify whether it still applies)**.
- **Train:** actual fare up to the entitled class, by the shortest direct route.
- **Road:** actual fare of public transport (government or recognised bus) up to the entitled class. Own car or
  taxi: as a rule, not paid beyond what public transport would cost **(verify)**.
- **Not paid:** daily allowance, hotel, local taxi at either end, food.
- Usually paid: reservation charges and Tatkal charges; agents' service charges when booked through authorised
  agents; some cancellation charges **(verify each)**.

**Leave**
- The officer must be on leave (casual leave counts) for the journey.
- **Leave encashment with LTC:** 10 days of earned leave can be encashed with each LTC, up to **60 days in the whole
  career**. Amount = (basic pay + DA) ÷ 30 × 10. This needs the **DA rate on the day**, so the app needs a DA
  table (new).

**Advance and time limits**
- Advance up to **90%** of the estimated fares (both ways). It must be refunded if the outward journey does not
  start within **30 days** of the advance.
- Claim: within **one month** of the return journey if an advance was taken, otherwise within **three months**
  **(verify)**. Late claims are forfeited unless relaxed.
- Family members may travel separately, within six months of the officer's journey **(verify)**.

### 1.2 What the app would do for LTC
- A new claim type: **LTC claim**. The officer enters: block year, home town or anywhere in India (or special
  dispensation), the family members travelling (relation, age; no other personal details), the journeys (each
  journey says who travelled), tickets and fares, and whether 10 days are encashed.
- The engine works out: each fare allowed against the entitled class, the encashment amount, the total, minus
  advance. Every line has its reason and rule, as in TA bills.
- **Warnings:** class above entitlement; Level 6–8 flying (outside the special sectors); claim late; family member
  over age or income limit (self-declared); journey outside the block; booking not through an authorised channel.
- **Things the app cannot know by itself:** which LTCs the officer already used in this block, and how many
  encashment days were already used in their career. These come from the service book. The app asks the officer
  to declare them, and prints the declaration for the office to check against the service book.
- Printout: the office's LTC claim form (please send a copy, as was done for the TA bill) plus the annexure.
- PFMS sheet: the PFMS LTC claim screen (please send a saved copy of the page, as was done for RPR-14).
- Checker and Register: as now. The Register can warn when the same officer has two LTC bills in one block
  half, or more than 60 days of encashment, **among bills passed on that computer**.

### 1.3 Size of the work
About the same as the team trip work: a new form, new rules, a new printout. It reuses most of what is built
(journeys, fares, class checks, the codec, Checker, Register, Excel).

---

## Part 2 — Medical reimbursement

### 2.1 Which rules apply in Kochi
- Kochi is a **CGHS city** (CGHS Wellness Centre, Gandhi Nagar, Ernakulam, opened 29.11.2019). Officers living in
  the CGHS area are covered by **CGHS**, not by the older **CS (MA) Rules, 1944**.
- CS (MA) Rules still apply to officers living **outside** a CGHS area (for example a unit posted in a town with
  no CGHS centre). **Please confirm which of your officers are CGHS card holders and which are not.**
- For a serving officer, the claim is paid by the **department** (not by CGHS), at **CGHS rates**, after the
  documents are checked. The app would help the officer prepare the claim and help the dealing hand work out the
  admissible amount.

### 2.2 The rules
**When a claim arises**
1. **Emergency** treatment in a hospital that is **not** on the CGHS list: paid at the **non-NABH rates of the
   city**, if the controlling authority accepts it was an emergency.
2. Treatment in a **CGHS-listed** hospital on referral, where the officer paid: paid at the CGHS package rate
   for that hospital type.
3. Medicines, tests and consultations (CS (MA) officers mainly; CGHS officers for items not supplied).
4. Medical **advance** for hospital treatment: up to **90%** of the estimate **(verify)**.

**The CGHS rate list (revised from 13.10.2025)**
- About **2,000 procedures**, each with a code and a rate.
- The rate depends on:
  - **city type** (Tier I / II / III; reports say Tier II about 10% and Tier III about 20% below Tier I — **(verify)**);
  - **hospital type**: NABH-accredited, non-NABH (15% lower), super-speciality (15% higher than NABH);
  - **ward entitlement**: the package rate is for a **semi-private** ward; **general ward −5%**, **private ward +5%**
    **(verify)**.
- **Ward entitlement by basic pay** (MoHFW OM of 28.10.2022): up to Rs 36,500 → general; Rs 36,501–50,500 →
  semi-private; above Rs 50,500 → private **(verify — one source showed different figures)**.
- **Room rent** (when charged outside a package): general Rs 1,500, semi-private Rs 3,000, private Rs 4,500 a day;
  ICU about Rs 5,400 a day, all ward types **(verify against the 2025 revision)**.
- A **package** covers the room, nursing, the operation, medicines and tests during the stay, for a fixed number
  of days (for example 1 day for day care, 3 for laparoscopic, 7 for most operations, 12 for specialised ones)
  **(verify)**. Longer stays, implants and some items are paid separately at their own ceiling rates.
- **Not paid:** items outside the rate list without approval, non-medical items (food for attendants, phone,
  toiletries), amounts above the rates.

**Documents** (typical): the claim form, the essentiality / emergency certificate signed by the hospital,
the discharge summary, the final bill with item-wise break-up, the payment receipts, prescriptions and
pharmacy bills, referral (if any), CGHS card copy.

### 2.3 What the app would do for medical
- A new claim type: **Medical claim**. The officer enters: patient (relation only — self, spouse, child, parent),
  CGHS card number, hospital, whether listed by CGHS and its type (NABH / non-NABH / super-speciality), dates,
  emergency or referral, and the **bill lines**.
- For each bill line the officer (or dealing hand) **picks the CGHS procedure** from a searchable list. The
  engine works out the CGHS rate for Kochi's city type, the hospital type and the officer's ward, and allows the
  lower of "amount paid" and "CGHS rate". Room rent, ICU and medicines are checked against their limits.
- **Warnings:** a line with no CGHS code picked; a ward above entitlement; a stay longer than the package days;
  a non-listed hospital without an emergency certificate; claim filed late.
- Printout: the department's medical claim form plus a line-by-line annexure (please send copies of the forms you use).
- Checker / Register / Excel: as now, plus a warning when the same hospital bill number is claimed twice.

### 2.4 The hard parts
1. **The rate list.** About 2,000 rows, revised from time to time. It must be typed in from the official CGHS
   lists (PDF/Excel on the CGHS site) and checked. It would be its own file with its own version number
   (like `rates.ts` has now), loaded only when a medical claim is opened, so the TA part stays fast.
2. **Judgement the app cannot make.** Whether it really was an emergency, whether a treatment was necessary, and
   which procedure code matches a hospital's bill line are decisions of the doctor, the CMO or the controlling
   authority. The app can only work out the amount **once those are decided**, and show what still needs a decision
   (like the "flagged items" in TA bills today).
3. **Privacy.** A medical claim holds health information (illness, treatment). This is more sensitive than a TA bill.
   Proposals:
   - nothing is sent anywhere (as now);
   - the diagnosis is kept to a short free-text field, which is **not** stored in the Register and **not** put in the
     Excel export, unless the office asks for it;
   - the QR code for a medical claim is off, so the printout does not carry health details in a code anyone can scan;
   - a "Clear this claim from this computer" button after printing.
4. **Two rule sets** (CGHS and CS (MA)) if some officers are outside CGHS areas.

### 2.5 Size of the work
Clearly bigger than LTC: about twice the effort, most of it in entering and checking the rate list and the screens
for picking procedures.

---

## Part 3 — Software changes (both)

1. **Claim kinds.** `kind` becomes `'tour' | 'ltc' | 'medical'`. The claim format goes to **version 3**; version 1
   and 2 files, QR codes, drafts and register entries are upgraded when opened (as was done for version 2). Old
   tour bills keep giving the same figures (tested).
2. **Start screen.** "What are you claiming? Tour (TA) / LTC / Medical." Each opens its own form.
3. **Rules,** still pure functions in `src/rules`: `src/rules/ltc/` and `src/rules/medical/`, with one entry point
   that picks the right one by `kind`. Shared pieces (money, dates, fares, class checks) stay where they are.
4. **Rates.** New files next to `rates.ts`:
   - `ltcRates.ts`: the class table, family income limit, encashment limits, time limits;
   - `daRates.ts`: DA percentages with their dates (needed for LTC encashment, and the family income limit);
   - `cghsRates` (large, loaded only when needed): procedures, city tiers, hospital types, ward rules, room rents.
   Each with its own version number printed on the bill, so the Checker can see if rates differ.
5. **Printouts and PFMS sheets:** one per kind, in the office's own forms.
6. **Checker:** opens any kind of bill and works it out again.
7. **Register and Excel:** a "Claim type" column; LTC block and encashment checks; medical duplicate-bill check;
   medical details kept out of the Register and Excel as above.
8. **Settings:** items marked TO CONFIRM for anything the orders leave unclear.
9. **Tests:** test-first as now, with worked examples you supply (real past claims with names removed are best).

---

## Part 4 — Suggested phases
1. **Phase A — LTC** (first: closest to what exists, little data). Rules, form, printout, PFMS sheet, Checker,
   Register checks.
2. **Phase B — Medical, CGHS** (the rate list, the form, the printout).
3. **Phase C — Medical, CS (MA)** (only if some officers are outside CGHS areas).

Each phase gets its own detailed plan for approval before any code, as with team trips.

## Part 5 — What I need from you
1. **Official orders** (PDF copies are best; I could not open the DoPT / MoHFW PDFs from here):
   - CCS (LTC) Rules with the latest DoPT FAQ (01.07.2025) and the special dispensation extension (September 2026);
   - the CGHS rate notification of 03.10.2025 and Kochi's city tier; the ward entitlement OM (28.10.2022).
2. **Forms:** the LTC claim form and the medical claim form your office uses; saved copies of the PFMS LTC and medical claim pages.
3. **Answers:**
   - Are all your officers CGHS card holders, or are some under CS (MA)?
   - Which medical claims are most common (emergency hospital stay, referral hospital stay, medicines/tests)?
   - For LTC, should the app keep a history of each officer's block use, or is the officer's declaration enough?
   - Should medical claims be kept in the Register at all?
4. **Worked examples:** two or three past LTC claims and medical claims, with names removed, and the amounts
   the office finally passed.

## Sources consulted (secondary — to be checked against official text)
- LTC air travel and Level 6–8 rule: DoPT clarification 18.01.2018; DoPT FAQ 01.07.2025 (via staffnews.in, gconnect.in, dopt.gov.in listings).
- LTC entitlement table and advance: EPFO / DoT / NACIN compilations of DoPT OMs (2017–2018).
- Special dispensation extension to 25.09.2028: staffnews.in, indianpaycalculator.in (September 2026).
- CGHS ward entitlement: Lok Sabha answer (August 2023) on MoHFW OM 28.10.2022.
- CGHS 2025 rate revision: Business Standard, Business Today, Upstox reports (October 2025).
- CGHS Kochi: Trivandrum CGHS notice (2020), parliamentary reply (December 2026), via staffnews.in.
