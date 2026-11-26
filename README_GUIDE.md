# README_GUIDE.md: how Rootline's README must look and read

The README is the first thing judges, mentors, recruiters and contributors see, and most of them give it 30 seconds. In that time it has to answer four questions:
1. What is this?
2. Does it work?
3. Can I trust it?
4. How do I run it?

Write it like a well-run open-source product page, not a hackathon dump.

Build the README in Stage 5, after the eval and QA, because it reports real results. Every number in it must come from `eval/results/*.json`, a test run, Lighthouse, or EVIDENCE in PLAN.md. Never invent or round up.

---

## Visual assets (make these first, store in `docs/readme/`)

Use these skills (see SKILLS.md):
- `/banner-design` for the banner
- `/mockup-device-3d` with flat frames for the hero image
- `/ecc:ui-demo` or gstack `/design-motion` for the demo GIF
- `/screenshots-marketing` for the screenshots
- gstack `/diagram` for the architecture diagram
- `/writing-guidelines` for the prose

| Asset | How to make it | Rules |
|---|---|---|
| `banner-light.svg` / `banner-dark.svg` | Hand-built SVG, 1280×320: the wordmark "Rootline", a one-line promise, and the root line drawn across, connecting three small nodes (family · legal help · employer). DESIGN.md tokens only. | No gradients, no stock art, no people. The text is real text, not an image of text, so it stays readable. |
| `hero.png` | A 1600×1000 composite: the immigrant home on a phone frame (left) and the attorney queue on desktop (right), both with Demo Family data. Captured with gstack `/browse` or Claude in Chrome. | Demo data only. No browser chrome clutter. Light theme. |
| `demo.gif` (or `demo.mp4` linked) | 20–30 s, 960 px wide: scan a notice → reminders created → scam check verdict → the attorney approves → the root line grows. | Under 8 MB. No cursor jitter. Captions in the frame are optional. |
| `screens/*.png` | One per key screen at 390 px (mobile) or 1440 px (desktop): Scam Shield verdict, Filing Pre-flight diff, Encounter Mode in Arabic (RTL proof), Remittance Saver, Employer permit radar. | The same frame style throughout. Each one is named for what it shows. |
| `architecture.mmd` | Mermaid source for the system diagram (it also renders inline in the README). | It must match ARCHITECTURE.md exactly. |

Serve light and dark versions with `<picture>`:
```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.svg">
  <img alt="Rootline — one shared, safe record for immigrant families, their legal help and their employers" src="docs/readme/banner-light.svg" width="100%">
</picture>
```

Every image has meaningful alt text. Images never carry information that isn't also in the text.

---

## Structure (in this order)

### 1. Banner + one-line promise
Under the banner, one sentence in plain words, for example: "Rootline helps immigrant families never miss a court date, avoid scams, and get their paperwork right, with their lawyer and employer on the same page."

### 2. Links row
Four links, centred, plain text separated by spaces. These four and no more:
- **Live demo**
- **3-minute video**
- **Docs**
- **Report a problem**

### 3. Badges (maximum 5, one row)
- CI status
- test count or coverage
- Lighthouse a11y score
- licence
- "safety gate: passing"

Every badge must be real and generated from CI or the eval. No vanity badges ("made with love", "AI-powered").

### 4. Hero image
`hero.png`, full width.

### 5. Why this exists
Three short paragraphs, no more:
- the problem in human terms (an immigrant family juggling notices, scams, permits and a lawyer they can't reach)
- what goes wrong today, with 3–4 evidence numbers from PLAN.md, each linked
- what Rootline changes

### 6. What it does
The 18 features as a table grouped under **Protect** and **Thrive**. Columns:

| Feature | What it does for the family | Engine(s) | Status |
|---|---|---|---|
| Never Miss a Date | Reads a notice, schedules reminders that say what's at stake | READ · RULE · REMIND | ✅ Live |

Status values: **Live**, **Live (simulated provider)**, **Thin**, with a footnote saying exactly what's thin. Be honest; judges respect it.

### 7. See it work
- `demo.gif`
- the 5 key screenshots in a 2-column grid (an HTML table with fixed widths so it renders on GitHub)
- one-line captions under each

### 8. How it's built
- the Mermaid architecture diagram
- three sentences on the four engines
- the rule "AI reads · rules decide · people judge", explained in two sentences

### 9. Trust and safety
A short section with real results:
- the safety gate categories and their pass rate (100% each)
- extraction accuracy per document type, with 95% CI, from the eval
- the hallucination controls: citations required, uncited sentences dropped, "needs check" on low confidence
- privacy: encryption, export and delete, no trackers. Link PRIVACY.md and SECURITY.md.
- what Rootline will never do (the list from PLAN.md)

### 10. Results table

| Measure | Result | How measured |
|---|---|---|
| Notice date extraction | 96.7% (95% CI …) | eval/results/2026-12-01.json, 30 notices |

Fill the rows from real runs only. If a number is missing, the row says "not measured yet".

### 11. Run it locally
- prerequisites (versions)
- a copy-paste block: clone, `.env` from `.env.example`, backend, frontend, seed, open
- demo accounts table (role · email · password from the seed). Invented accounts only, clearly marked demo.
- a "no API keys?" note: the fixture mode runs the full demo offline

### 12. Configuration
A short table of the important environment variables, with a link to CONFIGURATION.md for all of them. Explain the NVIDIA and Tavily key pools in one sentence each. Never show a real key.

### 13. Live vs simulated
A plain list: what's really connected in the deployed demo, and what's simulated (SMS/WhatsApp/voice providers, the detainee locator in demo mode, and so on).

### 14. Project structure
A trimmed tree (top two levels), with a one-line comment per folder.

### 15. Roadmap
"Next" items from BUILD.md, plus the real partner steps: legal-aid pilot, professional translation review, SMS provider. Five to eight bullets.

### 16. Team and acknowledgements
- Team Last_Call. Leader: Prottoy Saha Dip ([@ProttoyDip](https://github.com/ProttoyDip)). Add the other members' names and links only if the owner provides them; never guess.
- The data sources and organisations whose public information made this possible (from EVIDENCE).
- Design credits (required): the landing crowd and rolling links are adapted from Skiper UI (skiper-ui.com; attribution is required for its free components). The crowd builds on a CodePen by zadvorsky. Illustrations: Open Peeps by Pablo Stanley (CC0).
- Built for the International AI Builders Congress 2026, CloudCamp Bangladesh.

### 17. Licence and disclaimer
- The licence: ask the owner, suggesting MIT for code.
- One line: "Rootline is not a law firm and does not give legal advice. It helps people work with licensed attorneys and accredited representatives."

---

## Writing rules
- Plain, confident, specific. Short sentences. Active voice.
- Write for a busy reader: they should understand Rootline from sections 1–7 alone.
- No hype words: revolutionary, seamless, cutting-edge, game-changing, leverage, empower.
- No emoji walls. ✅ is allowed only in the status column.
- Headings in sentence case. No ALL-CAPS labels.
- Every claim has either a link (evidence), a file (results) or a command (reproduce it).
- Keep the README under ~350 lines. Move depth to docs/ and link it.

## Checks before it's done
- [ ] renders correctly on GitHub in light and dark mode (preview with gstack `/browse` on the GitHub file view after pushing, or a local GitHub-flavoured markdown preview before)
- [ ] every link works (run a link checker, e.g. `lychee` or `markdown-link-check`)
- [ ] every number traces back to an eval JSON file, a test run, Lighthouse or PLAN.md evidence
- [ ] images are under 1 MB each (GIF under 8 MB) and have alt text
- [ ] the quick start works from a fresh clone in a clean folder, followed exactly as written
- [ ] no secrets, no real personal data, no real case numbers in any image or text
- [ ] `/impeccable critique` on the rendered README page (hierarchy, scannability, slop check) and fixes applied
