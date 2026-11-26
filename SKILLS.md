# SKILLS.md: which skill or MCP for which job

This is mapped to the owner's installed skills (681 across UI UX Pro Max, Impeccable, Agent Skills, Taste Skill, OpenDesign, gstack, Hallmark, ECC and ponytail). Call a skill by typing `/name` in Claude Code. ECC skills are `/ecc:name` and ponytail skills are `/ponytail:name`.

## How to use this file
- **Core** skills run in every build, including the 60-minute final.
- **Full build** skills add depth when there is time. In a timed sprint, skip them unless a problem needs one.
- **One job, one skill.** Don't run two skills for the same job back to back (e.g. three different anti-slop critiques). Use the one listed here and move on.
- **Conflicts.** If a skill's advice conflicts with CLAUDE.md, BUILD.md, ARCHITECTURE.md, DESIGN.md or PLAN.md, the project files win. Note the conflict in the stage report.
- **Missing skill.** If one listed here isn't found, say so and continue with the next-best skill in the same row. Don't stall.

## Hard safety rules for skills
- **No skill may push, open a PR or deploy before the owner types "ship it"**:
  - gstack `/ship`, `/land-and-deploy`
  - `/ecc:pr`, `/ecc:prp-pr`
  - any skill that runs `git push`
- **Any skill that commits** (e.g. `/ecc:prp-commit`, gstack `/ship`, `/design-review` atomic commits) must use the ProttoyDip identity and add no co-author or AI lines. Check `git log -1 --format='%an <%ae>%n%b'` after each one, and amend if it's wrong.
- **No paid or external generation APIs** unless the owner asks: fal-*, imagegen, imagen, sora, replicate, venice-*, pixelbin, nanobanana, MiniMax-based skills. No generated images of people.
- **No code leaves the machine** for outside review (`/ecc:astra-review`, gstack `/codex`, `/ecc:council-multi-model`, `/ecc:multi-*`) unless the owner opts in.
- **Turn on guardrails at the start:** gstack `/careful` (warns before destructive commands) or `/ecc:safety-guard`.

---

## Stage 1: Plan and design direction

| Job | Core | Full build |
|---|---|---|
| Lock the quality bar as a contract | `/constraint-driven-development`: turn CLAUDE.md's non-negotiables into a written contract agents can't quietly lower | `/ecc:delivery-gate`: a stop hook that blocks "done" until checks pass |
| Sharpen the spec | gstack `/plan-ceo-review` | `/spec-driven-development`, gstack `/spec`, `/ecc:product-lens` |
| Engineering review | gstack `/plan-eng-review` | gstack `/autoplan` (runs CEO, design, eng and DX reviews together; use it instead of the separate ones when short on time) |
| Record hard decisions | — | `/ecc:architecture-decision-records` (docs/adr/) |
| API contract between web and API | `/ecc:contract-first` (OpenAPI) | `/api-and-interface-design`, `/ecc:api-design` |
| Design direction | `/ecc:frontend-design-direction`, then gstack `/design-consultation` | `/reference-design-contract`, `/design-md`, `/ui-ux-pro-max` |
| Anti-slop taste baseline | `/design-taste-frontend` (Taste Skill) | `/high-end-visual-design`, `/emil-design-eng` |
| Colour and contrast (OKLCH, AA table) | `/color-expert` | `/ui-ux-pro-max` |
| Component references | 21st.dev Magic MCP | `/design-md-library` (study only, never copy a brand) |
| Grade the design plan | gstack `/plan-design-review` | gstack `/design-shotgun` (compare 2–3 directions on a board) |
| Diagram the architecture | gstack `/diagram` (Mermaid + Excalidraw) | `/hand-drawn-diagrams` (matches the root-line feel) |

## Stage 2: Foundation and the four engines

| Job | Core | Full build |
|---|---|---|
| Build in thin slices | `/incremental-implementation` | `/ecc:orch-build-mvp` (spec → slices → TDD → review → gated commit) |
| Tests first | `/ecc:tdd-workflow` + `/ecc:python-testing` | `/test-driven-development` |
| FastAPI structure, Pydantic v2, auth | `/ecc:fastapi-patterns` | `/ecc:fastapi-review`, `/ecc:error-handling` |
| Next.js / React | `/ecc:react-patterns`, `/ecc:nextjs-turbopack` | `/frontend-ui-engineering`, `/ecc:react-performance` |
| Postgres, RLS, migrations | `/ecc:postgres-patterns` + Supabase MCP | `/ecc:database-migrations` |
| PII handling (encryption, access, audit) | `/ecc:healthcare-phi-compliance` (same patterns apply to immigration data) | `/ecc:security-review` |
| Key pool, model routing, retries | `/ecc:cost-aware-llm-pipeline` | `/ecc:prompt-caching-strategy` |
| Extracting A-numbers, receipt numbers, dates | `/ecc:regex-vs-llm-structured-text` (regex first, LLM only for what regex can't do) | `/ecc:visa-doc-translate` (reference for document OCR → translation) |
| Up-to-date library docs | `/ecc:documentation-lookup` (Context7 MCP) | `/source-driven-development`, `/ecc:search-first` |
| Locale files (en, es, bn, ht, ar) | `/ecc:i18n-sync` | — |
| Bangla text (normalisation, conjuncts, search) | `/ecc:bengali-nlp` | — |
| Shells and components | `/hallmark` + `/ui-styling` (shadcn/ui on our tokens) | `/shadcn-ui`, `/ui-skills` |
| First design check | `/impeccable` (shape, typeset, layout, colorize, critique) | `/web-design-guidelines` (Vercel interface rules) |
| Check the page in a browser | gstack `/browse` | Claude in Chrome |

## Stage 3: Protect features

| Job | Core | Full build |
|---|---|---|
| Each feature end to end | `/incremental-implementation` + `/ecc:tdd-workflow` | `/ecc:orch-add-feature` |
| Screens | `/hallmark` → `/impeccable critique` | `/design-taste-frontend` check |
| Untrusted documents and prompt injection | `/ecc:agent-security-hardening` | `/security-and-hardening` |
| Safety-critical outputs (deadlines, attorney summaries, rights card) | — | `/ecc:santa-method` (two independent reviewers must both pass) |
| Button-to-state bugs (emergency, approve, quick exit) | — | `/ecc:click-path-audit` |
| Accessibility while building | `/ecc:frontend-a11y` | `/ecc:accessibility` |
| Hard decisions | — | `/doubt-driven-development` (adversarial second look) |

## Stage 4: Thrive features and the design pass

| Job | Core | Full build |
|---|---|---|
| Each feature | `/incremental-implementation` + `/ecc:tdd-workflow` | `/ecc:orch-add-feature` |
| Design pass on every screen | `/impeccable` (adapt, harden, extract, animate), then gstack `/design-review` | `/ecc:gan-design` (bounded generate/evaluate loop on the weakest screen) |
| Motion (root line only) | `/impeccable animate` | `/ui-animation`, `/review-animations`, `/ecc:motion-foundations` |
| Polish details | — | `/ecc:make-interfaces-feel-better`, `/emil-design-eng` |
| Shared tokens and components | `/impeccable extract` | `/ecc:design-system`, `/design-system` (UI UX Pro Max) |
| Platform rules (WCAG 2.2, touch targets) | `/platform-design` | `/apple-hig` (iOS feel on phones) |
| Landing crowd (`vendor/crowd-canvas.tsx`, GSAP) | `/gsap-react` + `/gsap-performance` | `/gsap-core`, `/gsap-timeline` |
| Landing doors (`vendor/text-roll.tsx`, Motion) | `/ecc:motion-patterns` + `/review-animations` | `/ui-animation`, `/emil-design-eng` |
| RTL and long-string check | Claude in Chrome | `/browser-testing-with-devtools` (Chrome DevTools MCP) |

## Stage 5: Prove and ship

| Job | Core | Full build |
|---|---|---|
| AI evaluation set and regression | `/ecc:eval-harness` | `/ecc:ai-regression-testing`, gstack `/eval-plan` |
| Run all checks until green | gstack `/verify` or `/ecc:verification-loop` | `/ecc:checkpoint` |
| Code review | gstack `/review` | `/ponytail:ponytail-review`, `/ecc:python-review`, `/ecc:react-review`, `/ecc:fastapi-review` |
| Security review | gstack `/cso` + `/ecc:security-review` | `/ecc:security-scan` (Claude Code config), `/ponytail:ponytail-audit` |
| Whole-repo quality audit | — | `/ponytail:ponytail-audit`, gstack `/health` |
| QA and fixing | gstack `/qa` | `/ecc:browser-qa`, `/ecc:click-path-audit` |
| End-to-end tests | `/ecc:e2e-testing` (Playwright) | `/ecc:react-testing`, `/ecc:test-coverage` |
| Design audit | `/impeccable` (audit, polish) + `hallmark audit` | `/design-taste-frontend` final check |
| Accessibility | `/ecc:accessibility` + Lighthouse via Claude in Chrome | `/platform-design` |
| Performance | — | gstack `/benchmark`, `/ecc:benchmark`, `/performance-optimization` |
| Docs | gstack `/document-generate` | `/documentation-and-adrs`, `/ecc:update-docs` |
| Pre-release clean-up (secrets, private data) | `/ecc:opensource-pipeline` (sanitise before the repo goes public) | `/ecc:production-audit` |
| Commit hygiene | `/ecc:conventional-commit-review`, then check the identity | `/git-workflow-and-versioning`, `/ecc:git-workflow` |
| Launch checklist | `/shipping-and-launch` | `/ecc:deployment-patterns` |
| Push and deploy (**after "ship it" only**) | Render MCP + Vercel MCP + Supabase MCP. Push with plain git as ProttoyDip, or gstack `/ship` with its identity checked first. | gstack `/setup-deploy`, `/land-and-deploy` |
| After deploy | gstack `/browse` smoke test + Render logs + Vercel runtime errors | gstack `/canary`, `/ecc:canary-watch`, `/observability-and-instrumentation` |

## README (Stage 5, see README_GUIDE.md)

| Asset or job | Skill |
|---|---|
| Banner SVG (light and dark) | `/banner-design` (UI UX Pro Max), built with DESIGN.md tokens; no gradients, no people |
| Screenshots | `/screenshots-marketing` (Playwright) or `/full-page-screenshot`, with Demo Family data only |
| Hero image (phone + desktop) | `/mockup-device-3d`, with flat device frames only (switch off the glass and refraction effects; they're slop here) |
| Demo GIF / MP4 | `/ecc:ui-demo` (Playwright recording) or gstack `/design-motion` |
| Architecture diagram | gstack `/diagram` |
| README prose | `/writing-guidelines`, plus the writing rules in README_GUIDE.md |
| Rendered README critique | `/impeccable critique` |

---

## MCP servers

| MCP | Use | When |
|---|---|---|
| 21st.dev Magic | component references; rebuild with our tokens | Stages 1–4 |
| Supabase | inspect schema, apply reviewed migrations, advisors, logs | Stages 2, 5 |
| Context7 (via `/ecc:documentation-lookup`) | current FastAPI, Next.js, next-intl, Supabase docs | any stage |
| Chrome DevTools (via `/browser-testing-with-devtools`) | performance and console in a real browser | Stages 4–5 |
| Claude in Chrome | real-browser QA, Lighthouse, RTL check, screenshots | Stages 2–5 |
| Render | create the API service, environment variables, deploy, logs | Stage 5, after "ship it" |
| Vercel | create the web project, environment variables, deploy, runtime errors | Stage 5, after "ship it" |

## Data providers (not skills, part of the stack)
- **NVIDIA API Catalog** through the key pool. Models are chosen from `GET /v1/models` and recorded in docs/MODELS.md.
- **Tavily** through its key pool, with an `include_domains` allowlist per use case.

## The 60-minute sprint shortlist
If time is tight, use only these, in this order:
1. `/careful`
2. `/constraint-driven-development`
3. gstack `/autoplan`
4. `/ecc:frontend-design-direction`
5. `/design-taste-frontend`
6. `/incremental-implementation`
7. `/ecc:tdd-workflow`
8. `/ecc:fastapi-patterns`
9. `/ecc:i18n-sync`
10. `/hallmark`
11. `/impeccable`
12. gstack `/design-review`
13. `/ecc:eval-harness`
14. gstack `/review`
15. gstack `/cso`
16. gstack `/qa`
17. gstack `/verify`
18. `/ecc:opensource-pipeline`

After "ship it": the Render, Vercel and Supabase MCPs, then gstack `/browse`.
