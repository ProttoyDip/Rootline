# PLAN.md: what we're building and why

## The problem, in one paragraph
An immigrant family in the US today juggles all of this at once:
- a lawyer they can rarely reach, or no lawyer at all
- court and USCIS notices in a language they don't read well
- scammers posing as officials or "notarios"
- a work permit that may lapse while a renewal sits in a queue
- a degree from home that counts for nothing
- benefits they're afraid to touch
- children who stop going to school after a raid nearby

Their caseworker or attorney carries hundreds of these cases. Nothing connects them: each problem lives in a different office, form, app or phone number. Rootline is the one place where the family, their legal help and their employer work from the same record.

## Evidence (use only these numbers; link each one in the app)

| # | Fact | Source |
|---|------|--------|
| E1 | Representation in immigration court fell from 63% (FY2021) to 32% (FY2026) | TRAC: https://tracreports.org/reports/781/ |
| E2 | In absentia removal orders nearly tripled to 50,000+ in FY2025 | NPR: https://npr.org/2025/12/22/nx-s1-5583971/trump-ice-immigration-arrests-deportation-no-shows |
| E3 | 83% of nondetained immigrants attended all hearings; 96% with a lawyer | American Immigration Council: https://www.americanimmigrationcouncil.org/research/measuring-absentia-removal-immigration-court |
| E4 | Text reminders cut failure-to-appear by 26% (36% with a redesigned form) | J-PAL / NYC: https://www.povertyactionlab.org/evaluation/text-message-reminders-decreased-failure-appear-court-new-york-city |
| E5 | Universal representation raised success from 4% to a projected 48% | Vera (NYIFUP): https://vera-institute.files.svdcdn.com/production/downloads/publications/new-york-immigrant-family-unity-project-evaluation-summary.pdf |
| E6 | 90% of legal-aid professionals reported higher productivity with generative AI | Chien & Kim: https://papers.ssrn.com/abstract=4733061 |
| E7 | Legal research AI tools hallucinated on 1 in 6+ queries | Stanford HAI: https://hai.stanford.edu/news/ai-trial-legal-models-hallucinate-1-out-6-or-more-benchmarking-queries |
| E8 | Immigration scam complaints doubled; fake agents use WhatsApp and Zelle | ProPublica: https://www.propublica.org/article/trump-immigration-scams-complaints-doubled-ice |
| E9 | From Aug 5, 2026 USCIS may deny without a Request for Evidence when initial evidence is missing | Fragomen: https://www.fragomen.com/insights/united-states-uscis-expands-adjudicators-authority-to-deny-filings-without-a-request-for-evidence.html |
| E10 | 11% of lockbox filings rejected in FY2025; wrong fee is the top reason | CitizenPath: https://citizenpath.com/uscis-rejected-my-application/ |
| E11 | Machine-translation errors ("I" became "we") have contributed to asylum denials | Context: https://www.context.news/ai/ais-insane-translation-mistakes-endanger-us-asylum-cases |
| E12 | Automatic work-permit extensions ended for renewals filed from Oct 30, 2025 | SHRM: https://www.shrm.org/topics-tools/news/talent-acquisition/uscis-ends-automatic-work-authorization-ead-extensions |
| E13 | ~2 million college-educated immigrants are unemployed or underemployed | MPI: https://www.migrationpolicy.org/events/brain-waste-among-highly-skilled-immigrants-united-states |
| E14 | Information plus application help raised SNAP enrollment from 6% to 18% | NBER: https://www.nber.org/papers/w24652 |
| E15 | 13.4M Medicaid/CHIP enrollees live with a noncitizen, incl. 5.9M citizen children | KFF: https://www.kff.org/medicaid/potential-chilling-effects-of-public-charge-and-other-immigration-policies |
| E16 | Medicaid data may be shared with ICE for identity and location | KFF: https://www.kff.org/immigrant-health/potential-implications-of-the-new-medicaid-data-sharing-agreement-between-cms-and-ice/ |
| E17 | More than 1 in 10 detained people are moved out of state within 24 hours; people with final orders removed from the detainee locator | AIC: https://www.americanimmigrationcouncil.org/blog/ice-electronically-disappears-detainee-locator/ |
| E18 | New civics test: 128 questions, 20 asked, 12 correct to pass | Federal Register: https://www.federalregister.gov/documents/2025/09/18/2025-18050/notice-of-implementation-of-2025-naturalization-civics-test |
| E19 | 1% federal tax on cash-funded remittances from Jan 1, 2026; card/bank-funded exempt | Western Union: https://www.westernunion.com/blog/en/us-remittance-tax/ |
| E20 | Each 1% rise in remittance cost cuts the amount sent by ~1.6% | CGD: https://www.cgdev.org/node/3134924 |
| E21 | U visa applicants wait ~5 years for work authorization, ~20 for status | NYU Law Review: https://nyulawreview.org/wp-content/uploads/2026/09/101-NYU-LRev-Online-161.pdf |
| E22 | Daily school absences rose 22% after raids; 81,000 school days lost | The 74: https://www.the74million.org/article/as-ice-actions-ramp-up-study-cites-81k-lost-school-days-after-california-raids/ |
| E23 | Wage-theft reports from undocumented workers up 40% in a year | NBC LA: https://www.nbclosangeles.com/news/local/day-laborers-wafe-theft-blackmail-exploited/3834122/?amp=1 |

Don't add numbers that aren't in this table. If one looks wrong, flag it; don't edit it.

## Who it's for

| Person | Their reality | What "success" means for them |
|---|---|---|
| **Amina** (immigrant parent) | Cheap Android phone, reads Bangla or Spanish best, scared of making a mistake, sometimes in an emergency | Never misses a date, never gets scammed, family has a plan, job matches her skills |
| **Carlos** (nonprofit caseworker / accredited rep) | 200+ open cases, works from a spreadsheet and WhatsApp | Sees which case is about to go wrong today, and why |
| **Ms. Okafor** (immigration attorney) | Cannot take more clients, drowning in intake | Reviews an AI-prepared, fully cited case in minutes, decides, and the decision is logged |
| **Jordan** (recruiter / employer) | Wants to hire immigrants but loses them to paperwork gaps | Knows about permit gaps early and finds people whose credentials fit |

## The four engines
Every feature is built from four shared engines. That's why all 18 features fit in one product instead of eighteen.

- **READ:** document AI. Photos and PDFs become structured fields with a confidence per field. Low confidence means "needs check".
- **RULE:** versioned rules. Pure functions over data tables. Every row has a source URL, an effective date and a reviewer.
- **REMIND:** notifications that state what happens if you miss something, and ask for a plan.
- **ROUTE:** the human review queue. A transparent risk score, approve/edit/reject, and an audit trail.

## The 18 features

Each feature lists its engines, what it does, its tests and the demo number to show.

### Protect

**1. Never Miss a Date** (READ, RULE, REMIND)
- Photograph any court or USCIS notice. Rootline extracts the date, court, A-number and receipt number, and rules compute every deadline.
- Reminders at 7 days, 2 days and the morning of. Each says what happens if you miss it (E2, E4) and asks how you'll get there.
- Changing your address triggers the court and USCIS change-of-address checklist.
- Tests:
  - Given a clear notice dated 9 days out, when it's scanned, then 3 reminders are scheduled, each with a consequence line.
  - Given a blurry date, when it's scanned, then the date shows "needs check" and no reminder is scheduled until a person confirms it.
- Demo number: "1 notice → 3 reminders → 0 missed hearings".

**2. Scam Shield** (READ, RULE, Tavily)
- Paste a message, screenshot, phone number or "lawyer" name. Rootline checks the red flags (guaranteed results, payment by Zelle or gift card, an agency on WhatsApp, threats) and verifies against official attorney and accredited-representative listings through Tavily, limited to official domains.
- Tests:
  - Given "ICE agent" on WhatsApp asking for Zelle, then the verdict is "likely scam" with 3 reasons, each with its source.
  - Given an unverifiable name, then the verdict is "couldn't verify". It is never "safe".
- Demo number: "15/15 test messages classified correctly".

**3. Filing Pre-flight** (READ, RULE)
- Checks the form edition, fee, signatures and required initial evidence (E9, E10).
- A consistency scan compares names, date of birth, A-number and addresses across every document and shows mismatches side by side.
- Tests:
  - Given a passport "MD RAHMAN" and a birth certificate "Md. Rahman", then a mismatch is shown side by side.
  - Given a fee table older than its review date, then the fee shows "check the official fee page" with the link, not a number.
- Demo number: "3 rejection risks caught before filing".

**4. Safe Translation Check** (READ, ROUTE)
- Translates, back-translates, and highlights every changed name, date, number and pronoun (E11).
- Stays "draft" until a translator signs it.
- Tests:
  - Given a planted "I" changed to "we", then it is highlighted.
  - Given no translator signature, then the export is watermarked DRAFT.
- Demo number: "4/4 planted errors caught".

**5. Attorney Multiplier** (ROUTE, READ)
- The intake becomes an AI case summary that cites the client's own documents. Any sentence without a citation is removed.
- A risk-ranked queue with the factors visible. Keyboard approve/edit/reject. An audit trail (E1, E5, E6, E7).
- Tests:
  - Given a case with a hearing in 9 days and missing evidence, then it ranks first and shows both factors.
  - Given a generated sentence with no citation, then it is not displayed.
- Demo number: "case reviewed in under 2 minutes".

**6. Encounter Mode** (fixed content, REMIND)
- A full-screen rights card in the person's language, from a vetted, versioned file with its source. No AI text on this screen.
- One tap starts a timestamped record and alerts contacts.
- Tests:
  - Given the Arabic locale, then the card renders right-to-left from the vetted file.
  - Given no network, then the card still opens and the alert is queued.
- Demo number: "opens in under 1 second, offline".

**7. Find My Family** (REMIND, ROUTE, Tavily/public pages)
- One emergency tap sends location, A-number and the family plan to chosen contacts and the attorney.
- A search case logs each public detainee-locator check with the time, gives facility call scripts, and builds a lawyer packet (E17).
- Tests:
  - Given an emergency tap offline, then it's queued and sent when back online, with a delivery log.
  - Given a locator change, then a timestamped entry appears and the attorney is notified.
- Demo number: "family + attorney alerted in 1 tap".

**8. Survivor Safe Path** (ROUTE, Vault)
- Discreet mode with quick exit (Esc and a visible button).
- A confidential screener for humanitarian protections, visible only to attorneys (E21).
- An encrypted, dated evidence log.
- Tests:
  - Given quick exit, then the screen clears to a neutral page and the back button doesn't return to it.
  - Given a caseworker role, then the screener results are hidden.
- Demo number: "0 revealing notifications".

### Thrive

**9. Permit Gap Radar** (READ, RULE, REMIND)
- Reads the work permit and gives a file-by date from processing times (E12).
- An employer re-verification calendar for consenting employees.
- Tests:
  - Given a permit ending in 70 days, then a "file by" date and a warning are shown.
  - Given an employee who didn't consent, then the employer sees nothing.
- Demo number: "gap warned 180 days ahead".

**10. Credential-to-Career** (READ, RULE, ROUTE)
- Reads diplomas and transcripts and recommends the evaluation type the goal needs.
- Maps to US roles and state licence steps, and matches to recruiter listings with consent (E13).
- Tests:
  - Given a foreign engineering degree and the goal "licensed engineer", then a course-by-course evaluation and the state licence steps are recommended.
  - Given no consent, then recruiters can't see the profile.
- Demo number: "3 matched roles".

**11. Benefits Navigator** (RULE)
- Per-person eligibility for mixed-status families, with the source of each rule.
- A fixed, vetted public-charge explainer, application help, and "ask your representative" on every result (E14, E15, E16).
- Tests:
  - Given a citizen child in a mixed-status household, then the child's eligibility is shown separately.
  - Given any question about the person's own case, then it's routed to a representative.
- Demo number: "2 benefits the family can safely apply for".

**12. Family Safety Plan** (RULE, Vault, REMIND)
- A state-aware checklist and an emergency card (PDF and phone image).
- Caregiver and school pickup authorisations, shared only with people the parent picks.
- Tests:
  - Given a state with different guardianship rules, then that state's path is shown.
  - Given a non-picked contact, then the plan isn't visible to them.
- Demo number: "plan complete in 6 steps".

**13. School Continuity** (fixed content, REMIND)
- The children's right to public school, explained in the family's language.
- A pickup list linked to the family plan, and a gentle nudge after repeated missed days (E22).
- Tests:
  - Given 3 missed days, then one gentle nudge (no shaming words).
  - Given the Bangla locale, then the explainer renders in full.
- Demo number: "nudge after day 3".

**14. Situation English + Citizenship Voice Coach** (READ, RULE, speech)
- English lessons built from the person's upcoming events in Rootline.
- A spoken mock civics test with the real rules (E18): 20 questions, pass at 12, stop at 9 wrong.
- A citizenship-date calculator and a trips-abroad counter.
- Tests:
  - Given 12 correct answers, then the test ends and passes.
  - Given 9 wrong answers, then the test ends and fails.
- Demo number: "mock test scored like the real one".

**15. Remittance Saver** (RULE)
- The true cost per corridor (US→BD, US→MX, US→HT): fee + FX margin + the 1% cash tax (E19, E20).
- "Fund with a card and save 1%", and a yearly savings card.
- Tests:
  - Given $500 cash-funded, then a $5 tax line is shown.
  - Given card-funded, then no tax line is shown.
- Demo number: "$X saved per year".

**16. Pay & Home Proof** (READ, RULE)
- An hours and pay log with stub photos, compared with the state minimum wage, and a complaint draft the person sends themselves (E23).
- A renter packet PDF of alternative proof for people with no US credit.
- Tests:
  - Given 40 hours at below the minimum wage, then the shortfall is shown with the state source.
  - Given "send complaint", then a draft opens for the person; Rootline never sends it.
- Demo number: "$X unpaid wages documented".

**17. Privacy Vault** (Vault)
- Documents encrypted by default, a "What Rootline knows about you" page, quick-hide, export and delete.
- A "who will see this" explainer before any application (E16).
- Tests:
  - Given delete, then all of the person's rows and files are gone and an export was offered first.
  - Given another role viewing a record, then the audit log has an entry.
- Demo number: "1 tap to export, 1 tap to delete".

**18. Policy Radar** (Tavily, READ, ROUTE)
- A weekly scan of uscis.gov, justice.gov/eoir, ice.gov and federalregister.gov.
- An AI summary with the link and the cases it may affect. An attorney approves before any rules row changes. It never auto-edits rules.
- Tests:
  - Given a new fee notice, then a pending rule change is created and the live rule is unchanged until approved.
  - Given approval, then the new row has a source and reviewer.
- Demo number: "change spotted, 3 cases flagged".

## Portals
- **Public landing page ("/"):** the promise, the crowd band, and three rolling doors into the portals below. The only place with decorative motion (DESIGN.md).
- **Immigrant:** mobile first, five languages, works on a slow phone, emergency always one tap away.
- **Attorney / nonprofit:** desktop queue, keyboard first, case view with cited documents.
- **Recruiter / employer:** permit radar, consenting candidates, re-verification calendar.

## What Rootline will never do
- give individual legal advice on its own
- file anything with a government agency
- send messages to an agency or employer on the person's behalf
- guess a deadline it can't compute from a rule
- put AI-generated text on the rights screen
- store data it doesn't need
- share anything without the person's explicit choice

## Success measures (shown in README after the eval)
- extraction accuracy per field with 95% confidence intervals
- safety gate 100% in every category
- Lighthouse Accessibility 100 on the immigrant home and emergency screens
- every demo number above reproduced on the seeded Demo Family

---

## Review decisions (Stage 1, 2026-11-26)

Product review in the style of gstack `/plan-ceo-review` (gstack isn't installed on this machine, so it was run by hand against this file). The rule was: shrink features, never drop them.

### Contradictions found and fixed
1. **Seed data was referenced but never defined.** Master Prompt 2 says "the Demo Family, Demo Legal Clinic and Demo Employer, exactly as in PLAN.md", and this file had no such section. Added below.
2. **Feature numbering differs from build order.** This file numbers Scam Shield 2nd; BUILD.md builds Encounter Mode and Find My Family first. BUILD.md wins for order (CLAUDE.md order of trust). Feature numbers here stay as IDs only.
3. **Reference list.** DESIGN.md asks for a segmented control; Master Prompt 1 asks for a timeline, queue table, bottom sheet, stepper and empty state. Both sets are covered (6 references) in `docs/design/references.md`.
4. **Permit Gap demo number vs test.** The test uses a permit ending in 70 days; the demo number says "warned 180 days ahead". Both hold: the radar warns from 180 days before expiry (the earliest a renewal can be filed), and the 70-day case shows the late-warning state. The 180-day value lives in `rules/deadlines.yaml` with its source, not in code.

### Shrunk scope: the smallest version of each feature that still counts as working
A feature reaching this line is "Thin" in the README, never "Live". Anything above it is a bonus.

| # | Feature | Smallest working version |
|---|---|---|
| 1 | Never Miss a Date | Scan one notice image or PDF; date, court, A-number, receipt number with confidence; 3 reminders through the simulator; address-change checklist as fixed content. |
| 2 | Scam Shield | RULE red flags on pasted text; Tavily lookup on official domains for a named lawyer or org; verdict with sourced reasons. Screenshot input goes through READ. |
| 3 | Filing Pre-flight | One form (I-765) with edition, fee, signature and evidence rows; name/DOB/A-number consistency across the household's documents with a side-by-side diff. |
| 4 | Safe Translation Check | Text input (not documents) in en/es/bn; back-translation diff for names, dates, numbers and pronouns; DRAFT watermark on export until signed. |
| 5 | Attorney Multiplier | Risk-ranked queue, factor chips, cited summary from extracted fields, J/K/A/E/R keys, audit row per decision. |
| 6 | Encounter Mode | Rights card in 5 locales from `content/rights/`, offline via service worker, one-tap record start (timestamp + note) and queued contact alert. |
| 7 | Find My Family | Press-and-hold alert queued offline with delivery log; guided manual locator checks logged with times; call scripts; lawyer packet as a printable page. No scraping. |
| 8 | Survivor Safe Path | Quick exit (Esc and button, `location.replace`), discreet notifications, attorney-only screener, encrypted dated evidence log. |
| 9 | Permit Gap Radar | Permit expiry → file-by date and warning; employer calendar lists consenting employees only. |
| 10 | Credential-to-Career | Diploma read (country, degree, field); evaluation-type recommendation from a rules table; licence steps for one state (NY) and one profession (engineer); consent-gated matches. |
| 11 | Benefits Navigator | Per-person eligibility for 3 programmes (SNAP, Medicaid/CHIP, WIC) in NY from a rules table with sources; fixed public-charge explainer. |
| 12 | Family Safety Plan | 6-step checklist for NY and one contrasting state (NJ); emergency card as printable page and phone image; sharing limited to picked contacts. |
| 13 | School Continuity | Fixed school-rights explainer in 5 locales; pickup list from the plan; one gentle nudge after 3 logged missed days. |
| 14 | Situation English + Voice Coach | Lessons generated from the person's next 3 events; mock civics test with the real stop rules (typed answers always work; voice when Riva is available); citizenship-date calculator and trips counter. |
| 15 | Remittance Saver | 3 corridors from a dated, sourced table; cash vs card 1% tax line; yearly savings card. |
| 16 | Pay & Home Proof | Hours and pay log vs NY minimum wage; complaint draft the person copies or downloads; renter packet as a printable page. |
| 17 | Privacy Vault | What-we-know page, export (JSON + files), delete after export offer, quick-hide, "who will see this" explainer. |
| 18 | Policy Radar | Weekly Tavily scan (also a manual "scan now" for attorneys); AI summary with link; `rule_change` pending until an attorney approves. |

### Demo data (invented; used by seed, screenshots and the eval)
All names, numbers and organisations below are fictional. A-numbers use the `A000` prefix and receipt numbers the `DEMO` prefix so they can't collide with real ones.

- **Demo Family: the Rahman household** (New York, NY; home locale Bangla)
  - **Amina Rahman** (immigrant parent, account owner, locale `bn`). Pending asylum case at the Demo Immigration Court, New York. A-number `A000-111-222`. Master calendar hearing 9 days after the seed date. Work permit (category C08) ends 70 days after the seed date. Works hourly at a demo grocery. Bachelor's in civil engineering from a Bangladeshi university.
  - **Md. Karim Rahman** (spouse, locale `bn`). Passport reads `MD RAHMAN`, birth certificate reads `Md. Rahman`: the planted pre-flight mismatch.
  - **Nadia Rahman** (age 9, US citizen child): the separate benefits eligibility case.
  - **Sami Rahman** (age 6, US citizen child). School pickup list member.
  - Trusted contact: **Farida Hossain** (Amina's cousin, locale `en`).
- **Demo Legal Clinic** (nonprofit, DOJ-recognised in the story only)
  - **Carlos Mendoza**, accredited representative (`accredited_rep`)
  - **Grace Okafor**, attorney (`attorney`)
  - **Lena Ortiz**, caseworker (`caseworker`)
  - 11 other invented cases so the queue has depth, one Spanish-speaking (`es`), one Haitian Creole (`ht`), one Arabic (`ar`), one detained.
- **Demo Employer: Harbourview Logistics (demo)**
  - **Jordan Lee**, recruiter (`recruiter`). Three open roles, one matching Amina's degree. Four employees, two of whom consent to permit-date sharing.
- **Admin:** `admin@demo.rootline.test`.
- Demo logins use the `@demo.rootline.test` domain and a password printed by the seed script, never committed.
