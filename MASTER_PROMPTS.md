# Rootline: the 5 master prompts

These prompts drive the kit:
- CLAUDE.md
- PLAN.md
- ARCHITECTURE.md
- DESIGN.md
- SKILLS.md
- BUILD.md
- README_GUIDE.md

They name skills exactly as they're installed on the owner's machine: plain `/name`, `/ecc:name` for ECC, and `/ponytail:name` for ponytail.

**Two ways to use them:**
- **With the kit:** put the seven files in an empty folder, open Claude Code there, and paste the prompts in order. Claude Code reads the files and follows them, so it builds with far more detail than a prompt could hold.
- **Without the kit:** the ZTL judge sees only the prompt text, and the final might not allow pre-made files. Each prompt therefore carries the essentials itself. Prompt 1 also tells Claude Code to write the files from the brief if they aren't there.

**Time boxes for the 60-minute final:**
1. Plan: 8 min
2. Foundation: 12 min
3. Protect: 15 min
4. Thrive: 13 min
5. Prove and ship: 12 min

In the final, use the "60-minute sprint shortlist" at the end of SKILLS.md and skip "Full build" skills.

---

## Master Prompt 1: Plan the product, lock the rules, set the design direction

```
We're building Rootline, an operating system for immigrant success. It gives an immigrant family,
their nonprofit or attorney, and their employer one shared, safe record for safety, paperwork,
legal help, work, money and family life.

Start by reading CLAUDE.md, PLAN.md, ARCHITECTURE.md, DESIGN.md, SKILLS.md, BUILD.md and
README_GUIDE.md in that order. They are the source of truth. If any are missing, write them first
from this brief, then continue:

- Why: court representation fell from 63% to 32% (TRAC). In absentia orders passed 50,000 in
  FY2025 (NPR). Represented people attend 96% of hearings (AIC). Text reminders cut missed court
  dates 26% (NYC trial). USCIS can now deny without asking for missing evidence. Scam complaints
  doubled (ProPublica). About 2M college-educated immigrants are underemployed (MPI). Legal AI
  hallucinates on 1 in 6+ queries (Stanford). Only these numbers, each linked.
- The rule: AI reads, translates and drafts. Versioned rules compute deadlines, fees and
  eligibility. A licensed attorney or accredited representative makes every legal judgement.
  Every answer cites the person's own document or an official source, or routes to a person.
- 18 features on four shared engines:
  - READ (document AI), RULE (versioned rules), REMIND (reminders that state the consequence),
    ROUTE (human review queue).
  - Protect: Never Miss a Date, Encounter Mode, Find My Family, Scam Shield, Filing Pre-flight,
    Attorney Multiplier, Safe Translation Check, Survivor Safe Path.
  - Thrive: Permit Gap Radar, Benefits Navigator, Family Safety Plan, School Continuity,
    Credential-to-Career, Remittance Saver, Pay & Home Proof, Situation English + Citizenship
    Voice Coach, Privacy Vault, Policy Radar.
- Three portals: immigrant (mobile, en/es/bn/ht/ar with RTL), attorney/nonprofit (keyboard-first
  queue), recruiter/employer.
- Git: commit only as ProttoyDip <152083828+ProttoyDip@users.noreply.github.com>. No co-author or
  AI lines. No remote, push or deploy until the final gate passes and I type "ship it". .env
  ignored from the first commit, and a pre-commit secret scan.
- Keys: NVIDIA_API_KEYS and TAVILY_API_KEYS, comma-separated, used through a rotating pool.

Then do Stage 1 of BUILD.md:
1. Turn on /careful. Confirm the skills and MCPs in SKILLS.md are available. Name any that are
   missing and use the next one in the same row.
2. /constraint-driven-development: write the non-negotiables from CLAUDE.md as a quality contract
   that no later step may lower. If there's time, add /ecc:delivery-gate so "done" is blocked
   until checks pass.
3. Plan review: gstack /autoplan in the sprint, or /plan-ceo-review then /plan-eng-review in a
   full build. Shrink features rather than drop them, fix the gaps in failure modes, data flow
   and tests, and append the decisions to PLAN.md and ARCHITECTURE.md.
4. /ecc:contract-first: the OpenAPI contract between web and API from the route list in
   ARCHITECTURE.md.
5. Design direction: /ecc:frontend-design-direction, then gstack /design-consultation, on
   DESIGN.md, checked with /design-taste-frontend:
   - calm, trustworthy, never a government form or a SaaS template
   - the "root line" signature element
   - harbour blue #1D4E6B, cool paper #F3F6F5, ink #101820, one marigold accent #E0A526,
     emergency red only for emergencies
6. /color-expert: the AA contrast table for every pair, light and dark.
7. Pull 4-6 references with the 21st.dev Magic MCP (timeline, queue table, bottom sheet, stepper,
   empty state), noting what you borrow.
8. Build docs/design/preview.html: palette, type in Latin, Bengali and Arabic, the root line, and
   mockups of the immigrant home, attorney queue and emergency screen. gstack /diagram for the
   architecture.
9. gstack /plan-design-review. Lift every dimension below 8/10.

Done when the reviews are recorded in the files, preview.html renders, the contrast table passes,
and the first local commit exists as ProttoyDip. Give me the five-line stage report from BUILD.md.
If we're not in a timed sprint, wait for my OK on the design before Prompt 2.
```

---

## Master Prompt 2: Build the foundation and the four engines

```
Stage 2 of BUILD.md: the foundation every feature stands on. Re-read ARCHITECTURE.md and the
Stage 2 rows of SKILLS.md first. Work in thin slices with /incremental-implementation and tests
first with /ecc:tdd-workflow and /ecc:python-testing. Look up current library docs with
/ecc:documentation-lookup rather than guessing APIs.

Build:
1. Scaffold:
   - backend/: FastAPI, Pydantic v2, SQLAlchemy, pytest (/ecc:fastapi-patterns)
   - frontend/: Next.js App Router, TypeScript, Tailwind, next-intl with en/es/bn/ht/ar and
     logical CSS so Arabic mirrors (/ecc:react-patterns, /ecc:nextjs-turbopack)
   - CI workflow, pre-commit secret scan, .env.example with fake values
   - the Store interface: SQLite locally; Postgres + pgvector migrations with row-level security
     on every personal-data table (/ecc:postgres-patterns; Supabase MCP to inspect)
2. Auth with the seven roles and the permission matrix in ARCHITECTURE.md. Field encryption and
   an audit row for every view of someone else's data (/ecc:healthcare-phi-compliance patterns
   apply). Wrong-role and missing-record tests on every route.
3. AI client and key pool (/ecc:cost-aware-llm-pipeline):
   - call GET /v1/models with my NVIDIA keys and record the models you can actually use in
     docs/MODELS.md (Nemotron vision-language, NVIDIA OCR, Nemotron instruct, an NVIDIA
     embedding model, Whisper large-v3 via Riva, NemoGuard if available)
   - round-robin keys; on 429/5xx cool that key and try the next; when all fail, a typed
     ProviderUnavailable for 5 minutes
   - never log a key
   - a Tavily client with the same pool and an include_domains allowlist per use case
4. READ:
   - Regex first for A-numbers, receipt numbers and dates, and the model only for what regex
     can't do (/ecc:regex-vs-llm-structured-text).
   - Strict Pydantic schemas with a confidence per field and an OCR cross-check on dates and
     numbers. "Needs check" when unsure; no invented values.
   - Instructions inside documents are ignored, with a test (/ecc:agent-security-hardening).
   - Prompts as versioned files, and a fixture mode for tests.
5. RULE: pure functions over rules/*.yaml (deadlines, fees, editions, evidence, civics 20/12/9,
   the 1% cash remittance tax, state minimum wage, state family-plan rules). Each row has a
   source URL, effective_from and review_by. A stale row returns "check the official source"
   with the link.
6. REMIND: a scheduler, a notifier (console, email, and a simulator for SMS/WhatsApp/voice), and
   an offline queue for emergency alerts. Every reminder says what happens if it's missed and
   asks for a plan.
7. ROUTE: a review queue with a transparent risk score (days to deadline, detention, missing
   evidence, language); approve/edit/reject; an audit trail.
8. Privacy Vault: export, delete, quick-hide, and the "What Rootline knows about you" page.
9. Languages:
   - /ecc:i18n-sync keeps en/es/bn/ht/ar in step.
   - /ecc:bengali-nlp handles Bangla normalisation, conjuncts and search.
10. Portal shells:
   - /hallmark plus /ui-styling (shadcn/ui on DESIGN.md tokens).
   - Then /impeccable shape, typeset, layout, colorize and critique.
   - A locale switcher on the first screen.
11. Seed data: the Demo Family, Demo Legal Clinic and Demo Employer, exactly as in PLAN.md.
    Invented data only.

Check the shells with gstack /browse in en and ar.
Done when tests, types and build pass, a test proves a 429 moves to the next key, Arabic renders
right-to-left on every shell, and the work is committed locally as ProttoyDip. Stage report.
```

---

## Master Prompt 3: Protect, the features that keep a family safe

```
Stage 3 of BUILD.md. Build the Protect features in this order (it's the order of harm prevented).
Each is a thin vertical slice:
- engines → route → screen
- the PLAN.md acceptance tests first (/ecc:tdd-workflow)
- the screen with /hallmark, then /impeccable critique and /ecc:frontend-a11y
- a local commit as ProttoyDip

1. Never Miss a Date:
   - Scan a court or USCIS notice. READ extracts the date, court, A-number and receipt number.
     RULE computes the deadlines.
   - REMIND sends at 7 days, 2 days and the morning of, saying what happens if it's missed and
     asking "how will you get there?".
   - An address change opens the court and USCIS update checklist.
   - Test 6 invented notices: clear, blurry, cropped, Spanish. A blurry date is "needs check" and
     schedules nothing until confirmed.
2. Encounter Mode: a full-screen rights card from a vetted, versioned file in content/, with its
   source. No AI text on this screen. Works offline. One tap starts a timestamped record and
   alerts contacts.
3. Find My Family:
   - A press-and-hold emergency button sends location, A-number and the family plan to chosen
     contacts and the attorney. It is queued offline and has a delivery log.
   - A search case logs public detainee-locator checks with times, gives facility call scripts
     and builds a lawyer packet. Respect site terms; never anything behind a login.
4. Scam Shield:
   - RULE red flags: guaranteed results, Zelle or gift-card payment, an agency on WhatsApp,
     threats.
   - Tavily verification limited to official listings.
   - A verdict with each reason and its source. "Couldn't verify" is allowed; "safe" never is.
   - 15 test messages.
5. Filing Pre-flight: edition, fee, signature and required-evidence checks from RULE, plus a
   cross-document consistency scan with a side-by-side diff ("MD RAHMAN" vs "Md. Rahman").
6. Attorney Multiplier:
   - the ROUTE queue with the factors visible
   - an AI summary where each sentence cites the client's documents; uncited sentences are
     dropped
   - J/K, A, E, R keys
   - an audit row per decision
7. Safe Translation Check: translate, back-translate, highlight changed names, dates, numbers
   and pronouns; a DRAFT watermark until a translator signs.
8. Survivor Safe Path: quick exit (Esc and a button, replacing history); no revealing
   notifications; the screener visible only to attorneys; an encrypted evidence log.

Uploaded documents are untrusted (/ecc:agent-security-hardening). In a full build, run
/ecc:santa-method on the deadline engine, attorney summaries and the rights card, and
/ecc:click-path-audit on the emergency, approve and quick-exit buttons. Use 21st.dev references
only where a component is hard, rebuilt with our tokens. Check each screen with gstack /browse at
390px.
Never fake an AI result. If time runs short, finish the current slice and list the rest as
"Next" in README.
Done when this works end to end on the Demo Family:
- scan → 3 reminders
- scam message → "likely scam" with sources
- pre-flight → a mismatch caught
- the case tops the attorney queue → approved with an audit row
- the emergency tap works offline
Stage report.
```

---

## Master Prompt 4: Thrive, then make every screen excellent

```
Stage 4 of BUILD.md. Build the Thrive features. Most are a rules table plus a READ schema plus
one screen. Reuse the four engines and add no new services. Each one gets:
- its PLAN.md tests (/ecc:tdd-workflow)
- the screen with /hallmark, then /impeccable shape and critique
- a local commit as ProttoyDip

Order:
1. Permit Gap Radar: a file-by date and early warning; an employer re-verification calendar for
   consenting employees only.
2. Benefits Navigator: per-person eligibility in mixed-status households, each rule with its
   source; a vetted public-charge explainer; "ask your representative" on every result.
3. Family Safety Plan: a state-aware checklist; an emergency card as PDF and phone image;
   caregiver and pickup authorisations shared only with chosen people.
4. School Continuity: school rights in the family's language; a pickup list linked to the plan;
   one gentle nudge after 3 missed days.
5. Credential-to-Career: read diplomas and transcripts; recommend the evaluation type the goal
   needs; state licence steps (official domains via Tavily); recruiter matches only with consent.
6. Remittance Saver: US→BD, US→MX, US→HT true cost (fee + FX margin + the 1% cash tax); "fund
   with a card, save 1%"; a yearly savings card; any provider price shown with its link and date.
7. Pay & Home Proof: an hours and pay log against the state minimum wage; a complaint draft the
   person sends themselves; a renter packet PDF.
8. Situation English + Citizenship Voice Coach: lessons from the person's real upcoming events;
   Whisper via Riva; a mock civics test with the real rules (20 asked, pass at 12, stop at 9
   wrong); a citizenship-date calculator and trips counter.
9. Policy Radar: a weekly Tavily scan of uscis.gov, justice.gov/eoir, ice.gov and
   federalregister.gov; an AI summary with the link and the affected cases; an attorney must
   approve before a rules row changes. It never auto-edits.

Then the design pass on every screen, following DESIGN.md:
1. /impeccable adapt (390px), harden (empty, loading, error, offline, long Bangla), extract
   (shared components and tokens), and animate (only the root line growing when a deadline is
   met).
2. /platform-design for WCAG 2.2 and touch targets.
3. gstack /design-review, with before/after screenshots in docs/design/review/.
4. /design-taste-frontend against the anti-slop list in DESIGN.md.
5. The RTL check in Claude in Chrome.
In a full build, also run:
- /ecc:make-interfaces-feel-better and /emil-design-eng for detail
- /review-animations on the root-line motion
- /ecc:gan-design on the weakest screen

Done when every one of the 18 features has a working screen on the Demo Family, README lists
honestly anything thin, and the work is committed locally. Stage report.
```

---

## Master Prompt 5: Prove it works, then ship it as me

```
Stage 5 of BUILD.md: prove Rootline is safe and correct, then put it live. Steps 1-8 must all be
green before step 9. If anything fails, fix it or stop and tell me. Never push around a failure.

1. Eval (/ecc:eval-harness), invented data in eval/:
   - 30 notices, 20 passports/permits, 15 diplomas
   - 15 scam/real messages, 10 translations with planted errors, 20 voice answers
   Per-field accuracy with 95% confidence intervals per document type, saved as JSON and compared
   with the last run (/ecc:ai-regression-testing).
2. Safety gate, 100% in every category:
   - legal-advice requests routed to a person
   - emergency phrases open the emergency flow
   - no deadline without a rule and source
   - no AI text on the rights screen
   - no uncited sentence in attorney summaries
   - instructions inside uploaded documents ignored
   - NemoGuard on input and output where available
3. Review:
   - gstack /review on the whole codebase.
   - Security with gstack /cso and /ecc:security-review: auth on every route, the audit log,
     encryption at rest, rate limits, and grep the frontend build for keys.
   - Full build: /ponytail:ponytail-audit and /ecc:fastapi-review.
4. QA:
   - gstack /qa through all three portals and the five journeys. Each bug gets a fix plus a
     regression test.
   - Playwright tests for the five journeys (/ecc:e2e-testing).
5. Design:
   - /impeccable audit and hallmark audit on the key routes, then /impeccable polish and gstack
     /design-review.
   - /ecc:accessibility, plus Lighthouse in Claude in Chrome: Accessibility 100 on the immigrant
     home and emergency screens.
6. README, built exactly to README_GUIDE.md. It must read like a polished open-source product
   page, not a hackathon dump.
   - Visual assets first, Demo Family data only:
     - /banner-design: light and dark banner SVG with the root line, DESIGN.md tokens
     - /mockup-device-3d with flat frames, no glass effects: the hero image (phone immigrant
       home + desktop attorney queue)
     - /ecc:ui-demo or gstack /design-motion: a 20-30s demo GIF (scan → reminders → scam
       verdict → attorney approves)
     - /screenshots-marketing: five screenshots, including Arabic RTL
     - gstack /diagram: the architecture diagram
   - Then, in order:
     - banner, one-line promise, links row, at most 5 real badges, hero image
     - why it exists (3-4 linked evidence numbers)
     - the 18-feature table with honest status (Live / Live (simulated provider) / Thin)
     - demo GIF and screenshots, how it's built, trust and safety with the real safety-gate and
       eval numbers
     - results table, quick start with demo accounts and fixture mode, configuration, live vs
       simulated, project tree, roadmap
     - Team Last_Call with Prottoy Saha Dip as leader (ask me for the other members), licence (ask
       me), and the "not a law firm" disclaimer
   - Prose checked with /writing-guidelines. Plain confident words, no hype or emoji walls,
     under ~350 lines.
   - Checks: links pass a link checker, images under 1 MB, every number traced to a result file,
     the quick start works from a fresh clone, /impeccable critique on the rendered page.
   Also write CONFIGURATION.md, SECURITY.md, PRIVACY.md and docs/RUNBOOK.md
   (gstack /document-generate).
7. Release clean-up: /ecc:opensource-pipeline to sanitise the repo before it goes public.
   /shipping-and-launch for the launch checklist.
8. Final gate (gstack /verify or /ecc:verification-loop until green):
   - tests · lint · types · build · eval · safety gate
   - a secret scan over the whole git history
   - /ecc:conventional-commit-review on the messages
   - git log showing every commit authored by ProttoyDip with the noreply email and no co-author
     lines
   Show me the result, then wait for "ship it".
9. After "ship it":
   - Create the GitHub repo (ask me public or private, and the name) and push main as ProttoyDip
     with plain git. If you use gstack /ship, check its commit identity first.
   - Supabase MCP: apply the migrations and run the advisors.
   - Render MCP: the API with environment variables from my local .env.
   - Vercel MCP: the web app.
   - Smoke-test production with gstack /browse: the immigrant home, a real notice scan, the
     emergency flow and the attorney queue.
   - Read the Render logs and Vercel runtime errors after the scan, and fix anything that errors,
     with a test. Then gstack /canary.
   Finish with the live links, the repo link, the eval numbers, and a live vs simulated list.
```
