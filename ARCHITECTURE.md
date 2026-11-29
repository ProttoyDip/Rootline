# ARCHITECTURE.md: how Rootline is built

## Shape

```
                 ┌──────────────── Next.js (Vercel) ─────────────────┐
                 │ Immigrant portal │ Attorney/nonprofit │ Recruiter  │
                 └─────────┬──────────────────┬─────────────┬────────┘
                           │  HTTPS + session (role-scoped)  │
                 ┌─────────▼──────────── FastAPI (Render) ───▼────────┐
                 │  auth · permissions · audit log · rate limits       │
                 │ ┌──────┐ ┌──────┐ ┌────────┐ ┌───────┐ ┌─────────┐  │
                 │ │ READ │ │ RULE │ │ REMIND │ │ ROUTE │ │  VAULT  │  │
                 │ └──┬───┘ └──┬───┘ └───┬────┘ └───┬───┘ └────┬────┘  │
                 │    │   feature modules (18) compose engines │       │
                 └────┼────────┼─────────┼──────────┼──────────┼───────┘
                      │        │         │          │          │
     NVIDIA API Catalog   rules/*.yaml  notifier   review    Supabase Postgres
     (key pool)           (versioned)   (sim+email) queue    + pgvector + storage
     Tavily (key pool, official domains only)
```

## Repository layout

```
rootline/
  CLAUDE.md PLAN.md ARCHITECTURE.md DESIGN.md SKILLS.md BUILD.md
  README.md CONFIGURATION.md SECURITY.md PRIVACY.md .env.example
  backend/
    app/
      main.py            routes only, thin
      auth/              sessions, roles, permission matrix, audit log
      engines/read/      vision extraction, OCR cross-check, schemas
      engines/rule/      pure functions + loader for rules/*.yaml
      engines/remind/    scheduler, notifier interface, simulator, offline queue
      engines/route/     review queue, risk score, decisions
      vault/             encryption, export, delete, quick-hide
      ai/                provider client, key pool, prompts/*.v1.md, guard
      search/            Tavily client, key pool, domain allowlists
      features/          one module per feature (18), composing engines
      store/             Store interface; sqlite + postgres implementations
    rules/               fees.yaml, editions.yaml, evidence.yaml, deadlines.yaml,
                         civics.yaml, remittance.yaml, min_wage.yaml, family_plan.yaml
    content/             vetted fixed text: rights cards, public-charge explainer,
                         school rights, per locale, each with source + version
    tests/
  frontend/
    app/[locale]/(immigrant)/…  (attorney)/…  (recruiter)/…
    components/  lib/  messages/{en,es,bn,ht,ar}.json  styles/tokens.css
  eval/          datasets (invented), run_eval.py, results/*.json
  .github/workflows/ci.yml
```

## Roles and permissions

| Role | Can see | Can do |
|---|---|---|
| immigrant | own household | everything on own data; share/unshare; export; delete |
| trusted_contact | only what the immigrant shared with them | receive alerts; view family plan/emergency card |
| caseworker | assigned cases, shared items only | intake, reminders, prepare packets; no screener results |
| accredited_rep | assigned cases | everything caseworker can + approve in ROUTE |
| attorney | assigned cases incl. confidential screener | approve/edit/reject; legal notes; approve Policy Radar changes |
| recruiter | consenting candidates; consenting employees' permit dates | post roles; view matches |
| admin | system health, no case content by default | manage orgs; emergency access is logged and alerts the owner |

- Every route has a test for the wrong role and for a missing record.
- Every read of someone else's data writes an audit row: who, what, when, why.

## Data model (core tables)
- `household`, `person` (with locale and status category, never more detail than a feature needs)
- `document`: encrypted blob ref, type, extracted fields JSON, per-field confidence, `needs_check` flags
- `case`: household, org, type, stage; `deadline` (case, kind, due_at, rule_id, rule_version, source_url)
- `reminder`: deadline, channel, send_at, status, delivery log
- `review_item`: case, kind, risk_factors JSON, score, status, decided_by, decided_at, note
- `share`: owner, grantee, scope, expires_at
- `audit_log`: actor, action, subject, reason, at
- `rule_change`: proposed by Policy Radar, diff, source_url, status, approved_by
- `emergency_event` and `locator_check` (Find My Family)
- `credential`, `job_listing`, `match` (consent required)
- `pay_entry`, `remittance_estimate`, `plan_item` (family plan), `lesson_progress`

In production, every table holding personal data has row-level security in Postgres. SQLite is used for local runs and tests, behind the same Store interface.

## The AI layer

### Provider
- The NVIDIA API Catalog: OpenAI-compatible, at `https://integrate.api.nvidia.com/v1`.
- On startup in dev, call `GET /v1/models` with the pool and record the chosen IDs in `docs/MODELS.md`.
- Don't hard-code a model you haven't confirmed is callable.

| Role | Model family to pick from what's available |
|---|---|
| Document reading | Nemotron vision-language |
| Second reader (dates/numbers) | NVIDIA OCR |
| Summaries, drafts, translation, back-translation | Nemotron instruct |
| Embeddings (help guide + document search, pgvector) | NVIDIA embedding |
| Speech to text (voice coach, Situation English) | Whisper large-v3 via NVIDIA Riva |
| Safety check in/out | NemoGuard content safety, if available |

### Key pool (same pattern for Tavily)
- `NVIDIA_API_KEYS=k1,k2,k3`. Keys are used round-robin.
- On a 429 or 5xx, mark that key cooling for 60 s and try the next.
- If every key fails, mark the model unavailable for 5 minutes and return a typed `ProviderUnavailable`.
- Keys are never logged. The log shows `key#2` only.

### Every AI call
- A timeout (vision 30 s, text 20 s) and at most one retry on another key.
- Output is validated against a Pydantic schema. If invalid, there is one repair attempt, then "needs check".
- Rules for each field:
  - A field gets a value only if it is visible in the source.
  - Low confidence, or disagreement with OCR on a date or number, marks the field "needs check".
- Prompts live in `ai/prompts/*.v1.md`; a change creates v2 and the eval runs before and after.
- Text inside uploaded documents is data. Instructions found inside a document are ignored, and there's a test for this.
- Attorney summaries are generated sentence by sentence with citations. Uncited sentences are dropped.

### Tavily
Search and extract with `include_domains` set per use case:

| Use | Domains |
|---|---|
| Scam Shield | state bar sites, justice.gov/eoir (recognized orgs and accredited reps), uscis.gov |
| Policy Radar | uscis.gov, justice.gov/eoir, ice.gov, federalregister.gov |
| Pay proof | the state labour department domain |
| Credential | state licensing board domains |

Every result keeps its URL and the date it was fetched. Nothing un-cited reaches a user.

## Rules engine
- Rules are pure functions in `engines/rule/` that read `rules/*.yaml`.
- Each row has: `value`, `source_url`, `effective_from`, `review_by`, `reviewed_by`.
- A row past `review_by` returns `StaleRule` with the link, and the UI says "check the official source".
- Rules are only changed by a person, through a reviewed `rule_change` or a commit.
- Each rules file has table-driven tests, including boundary dates.

## Reminders and offline behaviour
- A scheduler runs every minute. The notifier interface has `console`, `email` (SMTP or dev mailbox) and `simulator` (SMS, WhatsApp, voice). The simulator shows exactly what would be sent.
- In the immigrant app, the emergency tap, Encounter Mode, the emergency card and upcoming reminders are cached locally (service worker plus IndexedDB). Emergency alerts queue offline and send on reconnect, with a delivery log.

## Privacy and security
- Field-level encryption for document blobs, A-numbers and IDs. Keys come from the environment, never the repo.
- Data minimisation per feature, listed in `PRIVACY.md`.
- Retention: documents until the person deletes them; audit logs 2 years; simulator messages 30 days.
- Export (JSON and the original files) and delete for each household.
- No third-party trackers, and no analytics that identify a person.
- Rate limits on uploads and AI routes. The upload size cap and MIME sniffing are enforced.
- CORS is restricted to the web origin. Security headers are set.
- The secret scan runs as a pre-commit hook and in CI, and over the full history before pushing.

## Failure modes (what the user sees)

| Failure | User sees | Never |
|---|---|---|
| All NVIDIA keys down | "We can't read this right now. Type the date or try again in a few minutes." Manual entry form. | a guessed value |
| Tavily down | Scam Shield: "couldn't verify", with the red-flag check still shown | "safe" |
| Rule row stale | "Check the official fee page" + link | an old number shown as current |
| Notifier provider down | reminder retried; in-app banner; caseworker alerted | silent failure |
| Offline | emergency, rights card, plan and reminders still work | a blank screen |
| Low-confidence field | "needs check" chip; person or caseworker confirms | auto-confirmed |

## API surface (shape, not a full list)
- `POST /documents` (upload) → `POST /documents/{id}/read` → `GET /documents/{id}`
- `GET /deadlines`, `POST /deadlines/{id}/confirm`, `GET /reminders`
- `POST /scam-check`
- `POST /preflight/{case_id}`
- `POST /translations`, `POST /translations/{id}/sign`
- `GET /queue`, `POST /queue/{id}/decision`
- `POST /emergency`, `GET /emergency/{id}/log`, `GET /locator-checks`
- `GET /chat`, `POST /chat`, `POST /queue/{id}/reply` (help chat: fixed rules keep personal text inside; representatives reply)
- `GET /benefits/{household_id}`, `GET /permit-radar`, `GET /matches`
- `POST /coach/session`, `POST /coach/answer`
- `GET /remittance/estimate`, `POST /pay-entries`, `GET /renter-packet`
- `GET /me/data`, `POST /me/export`, `DELETE /me`
- `GET /policy-radar`, `POST /policy-radar/{id}/approve`
- `GET /health` (no secrets, no PII)

## Deployment (only at the final gate)
- **API on Render:** a web service from `backend/`. Environment variables are set through the dashboard or the Render MCP.
- **Web on Vercel:** from `frontend/`, with `NEXT_PUBLIC_API_URL` only. No secret ever has a `NEXT_PUBLIC_` prefix.
- **Database:** Supabase Postgres with the pgvector extension. Migrations are applied through the Supabase CLI or MCP after review.
- **CI:** GitHub Actions runs tests, lint, types, build, the secret scan and the eval smoke test.

---

## Review decisions (Stage 1, 2026-11-26)

Engineering review in the style of gstack `/plan-eng-review` (run by hand; gstack isn't installed). Each decision closes a gap in failure modes, data flow or tests.

### Data flow
1. **Same-origin sessions through a thin proxy.** The web app (Vercel) and API (Render) are on different domains, and third-party cookies are blocked in most browsers. The browser talks only to Next.js; Next route handlers at `/api/*` forward to FastAPI with the session cookie. The cookie is `HttpOnly; Secure; SameSite=Lax`, first-party to the web origin. FastAPI still enforces every permission. The proxy holds no logic and no secrets except the API base URL.
2. **Sessions are server-side.** A `session` table (id hash, user, role, created, expires, revoked). Logout and "lost phone" revoke all sessions. Passwords use argon2id.
3. **Contract first.** `docs/api/openapi.yaml` is the contract between web and API. FastAPI's generated schema is diffed against it in CI; the frontend's types are generated from it.
4. **Upload path.** Upload → size cap (10 MB) and MIME sniff → encrypt → store → `POST /documents/{id}/read` is explicit (never automatic), so a person sees what will be read before any AI call.

### Failure modes added
| Failure | Decision |
|---|---|
| Render free tier sleeps, so an in-process scheduler can miss a reminder | Reminders are rows with `send_at`. A tick (`POST /internal/tick`, protected by a secret header) sends everything due and is idempotent (`status` transition `scheduled → sending → sent` in one transaction). In production a cron hits it every minute; locally the in-process loop calls the same function. |
| A reminder is sent twice | Unique `(deadline_id, offset)`; the send function claims the row before sending. Test. |
| Clock and time zones | All storage in UTC. Deadlines carry the court's time zone (from `rules/courts.yaml`); "the morning of" means 08:00 in the person's time zone. Boundary tests across DST. |
| Duplicate notice scan | A content hash on `document`; a second scan of the same file links to the first and creates no new reminders. |
| Notice moved by the court (new date) | Confirming a new date for the same case and kind supersedes the old deadline, cancels its unsent reminders, and logs why. |
| Whisper via Riva not exposed on the API catalog | Voice is an enhancement. The civics test and lessons always accept typed answers. If speech isn't callable, the mic button doesn't render (no fake transcript). Recorded in `docs/MODELS.md`. |
| Public detainee locator | Never automated or scraped. Find My Family guides a person through a manual check and logs the time and result they enter. |
| Offline emergency queue on a shared phone | The queue is stored in IndexedDB, encrypted with a per-device key, and cleared after delivery. Quick-hide also clears it. |
| AI returns a field not visible in the source | Schema validation requires a `source_span` (page and bounding box or text offset) per field; a value without one becomes "needs check". |

### Store
- One `Store` protocol with SQLite (local and tests) and Postgres (production). SQLAlchemy 2.x Core/ORM with Alembic migrations that run on both. RLS policies live in Postgres-only migrations and use `app.current_user_id` set per request.
- pgvector is used only for the help guide and document search; nothing in the safety path depends on it. SQLite falls back to keyword search.

### Testing decisions
- **Fixture mode** (`AI_MODE=fixtures`): every AI call has a recorded response keyed by prompt version and input hash. CI runs without keys.
- **Route test matrix:** a parametrised test walks every route in the OpenAPI contract × every role and asserts the permission matrix, plus a missing-record call. A new route with no matrix entry fails CI.
- **Rules:** table-driven tests per YAML file, including `review_by` boundary days (day before, day of, day after).
- **Clock:** a single injectable clock; no `datetime.now()` outside it (lint check).

### Model use (confirmed in Stage 2)
`docs/MODELS.md` is written from `GET /v1/models` with the owner's keys. Nothing is hard-coded until it's confirmed callable. If the vision model isn't available, READ uses OCR plus the instruct model on OCR text, and says so in MODELS.md.
