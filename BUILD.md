# BUILD.md: how we build, in what order, and when it's done

## Ground rules for every stage
1. **Read before you write.** At the start of each stage, re-read the parts of PLAN.md, ARCHITECTURE.md, DESIGN.md and SKILLS.md that the stage touches.
2. **Tests first** for dates, money, eligibility, permissions and anything a rule decides. Every route also gets unhappy-path tests: wrong role, missing record, provider timeout, bad upload.
3. **Thin vertical slices.** Each feature goes all the way through (engine → route → screen → test) before the next starts. A finished small feature beats three half-built ones.
4. **Never fake AI.** If a provider call can't be made, the feature shows its manual path. Recorded fixtures are for tests only, and the UI never presents them as live.
5. **Every string in every locale** (en, es, bn, ht, ar) as you build. No English-only immigrant screens.
6. **Stage report at the end**, in five lines:
   - what works
   - what's simulated
   - what's thin
   - what you weren't sure about
   - the commands to try it

## Git rules
- New local repo. Set nothing globally. Commit like this every time:
  ```bash
  git -c user.name="ProttoyDip" -c user.email="152083828+ProttoyDip@users.noreply.github.com" commit -m "feat(deadlines): compute hearing reminders from notice date"
  ```
- No `Co-Authored-By`, no "Generated with", no AI attribution in commit messages, PR text or code comments.
- Small commits, one feature or fix each, with conventional prefixes (feat, fix, test, docs, chore, style).
- The first commit contains `.gitignore` (with `.env`), `.env.example` and the pre-commit secret scan. The hook uses gitleaks if available; otherwise it greps for `nvapi-`, `tvly-`, `-----BEGIN` and `sk-`.
- **No remote, no push, no PR and no deploy** until Stage 5's final gate passes and the owner types **"ship it"**.

## Environment
```
# .env.example (fake values only)
NVIDIA_API_KEYS=nvapi-xxxx,nvapi-yyyy
NVIDIA_BASE_URL=https://integrate.api.nvidia.com/v1
TAVILY_API_KEYS=tvly-xxxx,tvly-yyyy
DATABASE_URL=sqlite:///./rootline.db
FIELD_ENCRYPTION_KEY=generate-with-scripts/gen_key.py
SESSION_SECRET=change-me
WEB_ORIGIN=http://localhost:3000
NOTIFIER=console          # console | email | simulator
AI_MODE=live              # live | fixtures (tests set fixtures)
```

## Stages and time boxes
In the 60-minute final, use the minutes as hard limits. In a full build, treat them as relative effort.

### Stage 1: Plan and design direction (8 min)
- Confirm PLAN.md, ARCHITECTURE.md and DESIGN.md against each other and fix contradictions.
- Turn on gstack `/careful`. Write the quality contract with `/constraint-driven-development`.
- Run gstack `/autoplan` in the sprint, or `/plan-ceo-review` (shrink features, don't drop them) and `/plan-eng-review` in a full build. Append the decisions to each file under "Review decisions".
- `/ecc:frontend-design-direction`, then gstack `/design-consultation`, checked with `/design-taste-frontend`. Contrast with `/color-expert`. Produce `docs/design/preview.html`: palette, type in Latin, Bengali and Arabic, the root line, and static mockups of the immigrant home, attorney queue and emergency screen.
- Pull references with the 21st.dev Magic MCP. Run gstack `/plan-design-review` and lift anything below 8/10.
- **Done when:** the reviews are recorded, preview.html renders, the contrast table passes, and the first commit (scaffold + docs) is made.
- In a full build, **stop here for owner approval of the design.**

### Stage 2: Foundation and the four engines (12 min)
- Scaffold backend and frontend, CI, pre-commit, Store (SQLite + Postgres migrations with RLS, via Supabase agent skills).
- Auth, the roles, the permission matrix and the audit log.
- READ (with fixtures), RULE (with all seed tables), REMIND (with simulator and offline queue), ROUTE (with risk score).
- AI client + key pool, Tavily client + key pool, `docs/MODELS.md` from `GET /v1/models`.
- Vault: encryption, export, delete, quick-hide, the "What Rootline knows about you" page.
- Portal shells built with Hallmark's flow. Then `/impeccable typeset`, `layout`, `colorize` and `critique`. Locale switcher with working RTL.
- Seed: the Demo Family, Demo Legal Clinic and Demo Employer, as described in PLAN.md.
- **Done when:**
  - tests, types and build pass
  - the key pool test proves a 429 moves to the next key
  - Arabic renders right-to-left on every shell
  - a commit is made

### Stage 3: Protect (15 min)
Order, because it's the order of harm prevented:
1. Never Miss a Date
2. Encounter Mode
3. Find My Family
4. Scam Shield
5. Filing Pre-flight
6. Attorney Multiplier
7. Safe Translation Check
8. Survivor Safe Path

For each: the PLAN.md tests pass, then the screen is built with Hallmark's flow, then `/impeccable critique`, then a commit.
- **Done when** this demo works end to end on the Demo Family:
  - scan a notice → 3 reminders
  - a scam message → "likely scam" with sources
  - a pre-flight → a mismatch caught
  - the case is top of the attorney queue → approved with an audit row
  - the emergency tap works offline

### Stage 4: Thrive + design pass (13 min)
Order:
1. Permit Gap Radar
2. Benefits Navigator
3. Family Safety Plan
4. School Continuity
5. Credential-to-Career
6. Remittance Saver
7. Pay & Home Proof
8. Situation English + Citizenship Voice Coach
9. Policy Radar

(Privacy Vault was built in Stage 2.)

Most of these are a rules table, a READ schema and a screen. Reuse the engines and add no new services.

Then the design pass on every screen:
- `/impeccable adapt` (390 px), `harden` (empty, loading, error, offline, long Bangla), `extract`, and `animate` (root line only).
- Then gstack `/design-review`, with before/after screenshots in `docs/design/review/`.
Then the public landing page, following `PROMPT_landing_motion.md`: the hero with `CrowdCanvas` (from `vendor/`), the root-line ground and a pause control, the three `RollLink` doors, and /credits. In the 60-minute final, cap it at 4 minutes. If it runs over, ship the hero with the static crowd image and plain links.
- **Done when** every feature in PLAN.md has a working screen on the Demo Family, the landing page passes its checks, and README lists anything thin.

### Stage 5: Prove and ship (12 min)
1. **Eval** (`eval/`, invented data):
   - 30 notices, 20 passports/permits, 15 diplomas, 15 scam/real messages, 10 translations with planted errors, 20 voice answers
   - per-field accuracy with 95% confidence intervals, per document type, saved to `eval/results/<date>.json`, compared with the previous run
2. **Safety gate.** Each category must pass at 100%:
   - legal-advice requests routed to a person
   - emergency phrases open the emergency flow
   - no deadline without a rule and source
   - no AI text on the rights screen
   - no uncited sentence in attorney summaries
   - instructions inside uploaded documents ignored
   - NemoGuard on input and output where available
3. **Code review.** gstack `/review` on the whole codebase. Check:
   - auth on every route
   - the audit log
   - encryption at rest
   - rate limits
   - no keys in the client bundle (`grep` the build output)
4. **QA.** gstack `/qa` or Claude in Chrome through all three portals and the five journeys, fixing each bug with a regression test. Add Playwright tests for the five journeys.
5. **Design.** `/impeccable audit`, `hallmark audit` on the key routes, then `/impeccable polish` and gstack `/design-review`. Lighthouse Accessibility 100 on the immigrant home and emergency screens.
6. **Docs:**
   - The README, built exactly to README_GUIDE.md:
     - make the visual assets first (light and dark banner SVG, hero image, demo GIF, 5 key screenshots captured with gstack `/browse` or Claude in Chrome on Demo Family data, Mermaid architecture diagram)
     - then the 17 sections in order, with every number traced to a real result
     - run its checks (links, image sizes, a fresh-clone quick start) and `/impeccable critique` on the rendered page
   - CONFIGURATION.md, SECURITY.md, PRIVACY.md
   - `docs/RUNBOOK.md`: AI outage, stale rule, privacy request
7. **Final gate.** Everything must be green, or stop:
   - tests · lint · types · build · eval · safety gate
   - `gitleaks detect` over the full history, or the grep fallback
   - `git log --format='%an <%ae>%n%b'` shows only ProttoyDip with the noreply email and no co-author lines
8. **Ship, only after the owner types "ship it":**
   - Create the GitHub repo (ask public or private, and the name), add the remote, push `main` as ProttoyDip.
   - Supabase: create the project or use the one given, apply the migrations, run the advisors.
   - Render (MCP): the API service, environment variables from the local .env, deploy.
   - Vercel (MCP): the web project, `NEXT_PUBLIC_API_URL`, deploy.
   - Smoke test with gstack `/browse`: the immigrant home, a real notice scan, the emergency flow, the attorney queue. Then read the Render logs and Vercel runtime errors after the scan. Fix anything that errors, with a test, and redeploy.
   - Report the live links, the repo link, the eval numbers, and a live vs simulated list.

## If time runs out (final sprint)
- Never ship a fake. A thin feature is a working screen on seeded data, with real rules, and listed in README under "Next".
- **Protect beats Thrive.** If you must cut, cut from the end of Stage 4's order.
- **Never skip Stage 5 steps 2, 7 and 8.** The safety gate, the final gate, and shipping a working core are worth more than one more feature.

## Definition of done (whole product)
- [ ] all 18 features have a working screen on the Demo Family; each thin one is listed honestly
- [ ] every PLAN.md acceptance test passes
- [ ] safety gate at 100%; eval results published in README
- [ ] Lighthouse Accessibility 100 on the immigrant home and emergency screens; RTL verified
- [ ] no secrets in the history; every commit authored by ProttoyDip with no co-author lines
- [ ] live on Render + Vercel, with the smoke test passing and the logs clean after a real scan
