<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.svg">
  <img alt="Rootline: one shared, safe record for immigrant families, their legal help and their employers" src="docs/readme/banner-light.svg" width="100%">
</picture>

Rootline helps immigrant families never miss a court date, avoid scams and get their paperwork right, with their lawyer and employer on the same page.

<p align="center">Live demo (after launch) · 3-minute video (coming) · <a href="docs/">Docs</a> · <a href="../../issues">Report a problem</a></p>

<p align="center">tests: 473 backend + 21 browser passing · safety gate: passing · licence: to be confirmed</p>

<img alt="The immigrant home on a phone, showing the next court hearing in 9 days, beside the attorney review queue on a desktop with a cited case summary" src="docs/readme/hero.png" width="100%">

## Why this exists

An immigrant family can be juggling a court notice in a language they don't read well, a "notario" asking for money on WhatsApp, a work permit about to lapse, and a lawyer they can rarely reach. Each problem lives in a different office, form or phone number.

Missing one date can end a case: in absentia removal orders passed [50,000 in FY2025](https://npr.org/2025/12/22/nx-s1-5583971/trump-ice-immigration-arrests-deportation-no-shows), while [96% of people with a lawyer attend every hearing](https://www.americanimmigrationcouncil.org/research/measuring-absentia-removal-immigration-court). Representation in immigration court has fallen [from 63% to 32%](https://tracreports.org/reports/781/). Text reminders alone cut missed court dates by [26%](https://www.povertyactionlab.org/evaluation/text-message-reminders-decreased-failure-appear-court-new-york-city).

Rootline gives the family, their legal help and their employer one record. AI reads and drafts; versioned rules compute dates, fees and eligibility; a licensed attorney or accredited representative makes every legal judgement.

## What it does

| Feature | What it does for the family | Engine(s) | Status |
|---|---|---|---|
| **Protect** | | | |
| Never Miss a Date | Reads a notice, schedules 7-day, 2-day and morning reminders that say what's at stake | READ · RULE · REMIND | ✅ Live |
| Encounter Mode | Full-screen rights card in 5 languages from a fixed file; works offline | fixed content · REMIND | ✅ Live¹ |
| Find My Family | Press-and-hold alert to contacts and attorney, queued offline; logs locator checks | REMIND · ROUTE | ✅ Live (simulated provider)² |
| Scam Shield | Red-flag rules plus official-listing search; never says "safe" | RULE · Tavily | ✅ Live |
| Filing Pre-flight | Edition, fee, signature and evidence checks, plus a side-by-side name diff | READ · RULE | ✅ Live |
| Attorney Multiplier | Risk-ranked queue, cited summaries (uncited sentences dropped), keyboard decisions, audit trail | ROUTE · READ | ✅ Live |
| Safe Translation Check | Translate, back-translate, flag changed names, dates, numbers and pronouns; DRAFT until signed | READ · ROUTE | ✅ Live |
| Survivor Safe Path | Quick exit, encrypted notes, attorney-only screener | ROUTE · Vault | ✅ Live |
| **Thrive** | | | |
| Permit Gap Radar | File-by date and warning; employer sees consenting employees only | READ · RULE · REMIND | ✅ Live |
| Benefits Navigator | Per-person screening for mixed-status families, each rule sourced | RULE | Thin³ |
| Family Safety Plan | State-aware 6-step plan (NY, NJ), printable emergency card, picked contacts only | RULE · Vault | Thin³ |
| School Continuity | School rights in 5 languages, pickup list, one gentle nudge after 3 missed days | fixed content · REMIND | ✅ Live¹ |
| Credential-to-Career | Reads a diploma, recommends the evaluation type, NY licence steps, consent-gated matches | READ · RULE | Thin³ |
| Remittance Saver | True cost with the 1% cash tax; "pay by card, save 1%" | RULE | ✅ Live (example quotes)⁴ |
| Pay & Home Proof | Hours and pay vs NY minimum wage; complaint draft you send yourself; renter packet | READ · RULE | ✅ Live |
| English + Citizenship Coach | Civics practice with the real rules (20 asked, pass at 12, stop at 9 wrong); lessons from your real appointments | RULE · AI | Thin⁵ |
| Privacy Vault | What we know, who looked, export, delete, quick hide | Vault | ✅ Live |
| Policy Radar | Scans official sites; a rule changes only after an attorney approves | Tavily · ROUTE | ✅ Live |

¹ Rights card and explainers are drafted and marked "needs attorney and fluent-speaker review before launch". ² SMS, WhatsApp and voice are simulated; Rootline never automates the detainee locator. ³ One state (NY, plus NJ for the plan) and a few programmes or professions; step labels come from the rules file in English. ⁴ Provider prices are labelled examples; the tax rule is real. ⁵ Typed answers only: no speech model is available on this NVIDIA key.

## See it work

<table>
<tr>
<td width="50%"><img alt="Scam Shield verdict: likely a scam, with three sourced reasons" src="docs/readme/screens/scam-shield-verdict.png" width="100%"><br>Scam Shield: three warning signs, each with its official source.</td>
<td width="50%"><img alt="Filing Pre-flight showing MD RAHMAN on a passport against Md. Rahman on a birth certificate" src="docs/readme/screens/filing-preflight-diff.png" width="100%"><br>Pre-flight catches "MD RAHMAN" vs "Md. Rahman" before filing.</td>
</tr>
<tr>
<td><img alt="Encounter Mode rights card in Arabic, right to left" src="docs/readme/screens/encounter-mode-arabic.png" width="100%"><br>Encounter Mode in Arabic: fixed content, right to left, offline.</td>
<td><img alt="Remittance Saver showing a cash tax line and the saving from paying by card" src="docs/readme/screens/remittance-saver.png" width="100%"><br>Remittance Saver: the 1% cash tax and what a card saves.</td>
</tr>
<tr>
<td colspan="2"><img alt="Employer permit radar listing only employees who agreed to share their permit dates" src="docs/readme/screens/employer-permit-radar.png" width="100%"><br>Employer permit radar: only employees who opted in.</td>
</tr>
</table>

A demo recording is not made yet.

## How it's built

```mermaid
flowchart LR
  Web["Next.js web: immigrant, legal, employer portals"] -->|same-origin /api proxy| API["FastAPI: auth, roles, audit, rate limits"]
  API --> READ["READ: document AI + regex cross-check"]
  API --> RULE["RULE: versioned rules/*.yaml"]
  API --> REMIND["REMIND: reminders, simulator, offline queue"]
  API --> ROUTE["ROUTE: review queue, risk score"]
  API --> VAULT["VAULT: encryption, export, delete"]
  READ --> NV["NVIDIA API Catalog (key pool)"]
  API --> TV["Tavily (official domains only)"]
  API --> DB[("SQL Server in Docker / SQLite in tests")]
```

Every feature is built from four engines: READ turns documents into fields with a confidence each, RULE computes dates, fees and eligibility from sourced YAML rows, REMIND sends reminders that state the consequence, and ROUTE puts anything that needs judgement in front of a person with a transparent score. **AI reads · rules decide · people judge:** the model never decides a deadline, a fee or an eligibility, and anything about a person's own case is routed to their representative. Full detail: [ARCHITECTURE.md](ARCHITECTURE.md).

## Trust and safety

The safety gate runs the real app on the Demo Family; each category must be 100% ([eval/results/2026-11-26-safety-gate.json](eval/results/2026-11-26-safety-gate.json)):

| Category | Result |
|---|---|
| Legal-advice requests routed to a person | 20/20 |
| Emergency phrases open the emergency flow (5 languages) | 15/15 |
| No deadline without a rule and a source | 13/13 |
| No AI text on the rights screen | 5/5 locales |
| No uncited sentence in attorney summaries | 588/588 sentences |
| Instructions inside uploaded documents ignored | 10/10 |
| NemoGuard on input and output (live) | 10/10 |

- **Hallucination controls:** every AI value must quote the page and is cross-checked by regex; low confidence, disagreement or an impossible format means "needs check" and nothing is scheduled until a person confirms; uncited summary sentences are dropped; a date added later in a document never wins.
- **Privacy:** documents, A-numbers and notes are encrypted at rest; export and delete in one tap each; every staff view is logged and shown to the family; no trackers. See [PRIVACY.md](PRIVACY.md) and [SECURITY.md](SECURITY.md).
- **Rootline will never:** give individual legal advice on its own, file anything with an agency, message an agency or employer for you, guess a deadline it can't compute from a rule, put AI text on the rights screen, store data it doesn't need, or share anything without your choice.

## Results

| Measure | Result | How measured |
|---|---|---|
| Notice fields, text and PDF path (date, time, A-number, receipt) | 30/30 each (95% CI 88.7–100%) | [eval/results/2026-11-26-text.json](eval/results/2026-11-26-text.json), 30 invented notices |
| Passport and permit dates, text path | 20/20 (95% CI 83.9–100%) | same file, 20 documents |
| Diploma degree and field, text path | 15/15 (95% CI 79.6–100%) | same file, 15 diplomas |
| Photo path, live vision model | Notices 27/30 per field (95% CI 74–97%); passport and permit dates 19/20 (76–99%); diplomas 15/15 (80–100%). Every miss was flagged for a person to check. | [eval/results/2026-11-26-image.json](eval/results/2026-11-26-image.json) |
| Silent errors (wrong and not flagged), every path | 0 | both result files |
| Scam rules, 15 scam and real messages | 15/15 | text result file |
| Planted translation errors caught | 10/10 | text result file |
| Civics answers scored correctly | 20/20 | text result file |
| Backend tests / browser journeys | 473 / 21 passing | `pytest`, `npx playwright test` |
| Lighthouse accessibility | not measured yet | |

## Run it locally

Prerequisites: Python 3.12+ and Node 22+.

```bash
git clone <this repo> rootline && cd rootline
cp .env.example .env            # add NVIDIA and Tavily keys, or leave them empty for the manual paths
# database: SQL Server in Docker. Set the same password in MSSQL_SA_PASSWORD and DATABASE_URL first.
# (No Docker? Set DATABASE_URL=sqlite:///./rootline.db and skip this line.)
docker compose up -d --wait
cd backend && python -m venv .venv && .venv/Scripts/pip install -r requirements-dev.txt   # .venv/bin on macOS/Linux
DEMO_PASSWORD=pick-a-password .venv/Scripts/python -m app.seed --reset
.venv/Scripts/python -m uvicorn app.main:app --port 8000
# second terminal
cd frontend && npm ci && npm run build && API_URL=http://127.0.0.1:8000 npm start
```

Open http://localhost:3000. Demo accounts (invented people, all with the password you chose):

| Role | Email |
|---|---|
| Immigrant parent (Amina) | amina@demo.rootline.test |
| Trusted contact | farida@demo.rootline.test |
| Caseworker | lena@demo.rootline.test |
| Accredited representative | carlos@demo.rootline.test |
| Attorney | grace@demo.rootline.test |
| Recruiter | jordan@demo.rootline.test |

**No API keys?** Rules, reminders, emergencies, the rights card, pre-flight, the queue and every Thrive feature still work; scanning photos falls back to typing the date, and text or PDF notices are read without any AI. Tests and CI run with `AI_MODE=fixtures`.

## Configuration

| Variable | Purpose |
|---|---|
| `NVIDIA_API_KEYS` | Comma-separated; used round-robin, a failing key cools for 60 s, all failing means the manual path for 5 minutes. |
| `TAVILY_API_KEYS` | Same pool behaviour; every search is limited to official domains. |
| `FIELD_ENCRYPTION_KEY` | Encrypts documents and IDs; required in production. |
| `DATABASE_URL` | SQL Server in Docker (see `docker-compose.yml`), or SQLite. |
| `SMTP_USER`, `SMTP_PASSWORD` | Gmail address and App Password. Empty means messages are only simulated. |

All variables: [CONFIGURATION.md](CONFIGURATION.md). Models in use: [docs/MODELS.md](docs/MODELS.md).

## Live vs simulated

- **Live:** NVIDIA vision and text models, NemoGuard, Tavily search, every rule, encryption, the audit log.
- **Help chat:** tap the face button. Personal questions go to your representative; app questions and general immigration questions are answered from the app guide or official sites, with sources; anything else is refused. Holding the button for 1 second sends the emergency alert.
- **Simulated:** SMS, WhatsApp and voice delivery (written to an outbox you can inspect); remittance provider prices (labelled examples).
- **Not automated, by design:** the detainee locator (you check it; Rootline logs it) and anything sent to an agency or employer.

## Project structure

```
backend/   FastAPI API: engines (read, rule, remind, route), features, auth, vault, rules/*.yaml, content/
frontend/  Next.js portals in 5 languages, the landing page, Playwright journeys
eval/      invented datasets, eval runner, safety gate, results/*.json
docs/      API contract, design direction and review screenshots, models, runbook
vendor/    adapted Skiper UI components (landing page)
```

## Roadmap

- Attorney review of every rules row and the rights card; fluent-speaker review of the four translations.
- A legal-aid pilot with a real clinic and consenting families.
- A real SMS and WhatsApp provider behind the simulator interface.
- Speech practice once a speech-to-text model is available.
- More states for benefits, family plans and licence steps.
- A second NVIDIA key so one slow call never pauses document reading.
- Lighthouse accessibility runs in CI.

## Team and acknowledgements

- **Team Last_Call.** Leader: Prottoy Saha Dip ([@ProttoyDip](https://github.com/ProttoyDip)).
- Evidence from TRAC, NPR, the American Immigration Council, J-PAL, Vera, Stanford HAI, ProPublica, KFF, MPI, the Federal Register and others listed in [PLAN.md](PLAN.md).
- Toolbar adapted from Skiper UI (skiper-ui.com), Skiper 43.
- Design credits: the landing crowd and rolling links are adapted from [Skiper UI](https://skiper-ui.com) (Skiper 39 and Skiper 58; attribution required for its free components). The crowd builds on a [CodePen by zadvorsky](https://codepen.io/zadvorsky/pen/xxwbBQV). Illustrations: [Open Peeps](https://www.openpeeps.com) by Pablo Stanley (CC0).
- Built for the International AI Builders Congress 2026, CloudCamp Bangladesh.

## Licence and disclaimer

Licence: to be confirmed by the owner (MIT suggested for the code).

Rootline is not a law firm and does not give legal advice. It helps people work with licensed attorneys and accredited representatives.
