# Adoption: master design into Rootline

Source: `docs/design/master_design.md`. Paths are under `frontend/`. **Take** = port as is, **Adapt** = port with changes, **Skip** = leave out.
Status: done on `local/master-design` (2026-11-29). Changes from the plan: `.num` kept as an alias of `.tabular`; phones keep the still light (speed); the headline drift was kept.

## Tokens, type, space

| Master piece | Rootline target | Verdict | Why |
|---|---|---|---|
| Neutral tokens (paper*, ink*, rule*) | `app/globals.css` | Adapt | Same names, Rootline values. Inputs use `ink-faint` for their border: `rule-strong` is 1.63:1, under 3:1 |
| Accent tokens (neel*, on-neel, stitch, dye*) | same | Adapt | Harbour values. `stitch` darkened to about `#5F8BA6` (proposed `#7FA6BD` is 2.39:1 and the root line carries meaning) |
| turmeric | same | Adapt | Marigold, borders and icons only. The filled "today" pill goes (ink on it is 4.18 light, 1.86 dark) |
| red / amber / green with -tint, -line | same | Adapt | Light amber `#8A5300` (proposed `#B26B00` is 3.87:1), green `#246A4B` (proposed is 4.18 on sunk). Add `--red-fill #C62828`: white on dark-mode red is 2.46:1 and that is the emergency button |
| foil tokens | none | Skip | Medicine material |
| `.landing-light`, `[data-theme]`, media query, print | `app/globals.css` | Take | Structure as is |
| shadow-soft, shadow-lift, radius-card/chip | same | Take | |
| `@theme inline` | same | Adapt | No foil; Arabic in the font stacks |
| Body and display fonts | `app/[locale]/layout.tsx` (next/font) | Adapt | Instrument Sans with `latin-ext` (Haitian Creole, Spanish), Hind Siliguri, Anek Bangla, Schibsted (no italic), Noto Sans Arabic. Remove `@fontsource/*` |
| Poppins, `.font-brand*`, `.brand-on-*` | none | Skip | OushodhSathi wordmark |
| `.font-display`, `:lang(bn)` line height | `globals.css` | Adapt | Also `:lang(ar)`: tracking 0, line height 1.6 |
| Type sizes, container, reading column, `--section-y`, big card, sticky bar, touch targets | screens, `globals.css` | Take | Family screens 18px body |
| Existing Rootline colour classes (191 uses), hex in CrowdBand and themeColor | all components | Adapt | Rename to master tokens; no hex left in components |

## Global CSS

| Master piece | Target | Verdict | Why |
|---|---|---|---|
| Base, selection, focus, scrollbar, `.tabular`, micro-interactions, `.press`, `.lift` | `globals.css` | Take | `.num` callers move to `.tabular` |
| `.stitch-x/y` | `globals.css`, `components/RootLine.tsx` | Take | RootLine stays the signature |
| `.dyed-cloth`, `.dyed-band` | `globals.css` | Take | Harbour; one of each per page |
| foil, perforated, foil-chip | none | Skip | |
| (new) `.doc-paper` | `globals.css` | Adapt | Replaces foil: notice sheet with folded corner |
| `page-in`, reveal, `breathe`, reduced motion, print | `globals.css` | Take | |
| Theme images, FAQ | none | Skip | No FAQ or paired screenshots on the site |
| assemble, settle, snap-*, label-in-*, reveal-x/y | none | Skip | Only used by the medicine connector |
| `.hero-*` | `globals.css` | Adapt | Rewritten as NoticeDemo start states |
| `.marquee*` | `globals.css` | Adapt | Mirrors in RTL; pairs renamed |
| `.story-*`, `.lens-*`, `.call-ring`, `.key-glow` | `globals.css` | Take | |
| `.demo-fit*`, `.brand-chip`, `.greet-line`, `.sathi-wave` | none | Skip | |
| `.sathi-eye*` | `globals.css` | Adapt | Renamed `.helper-*` |

## Libraries and foundations

| Master piece | Target | Verdict | Why |
|---|---|---|---|
| `format.ts` | `lib/format.ts`, `lib/utils.ts` | Skip | Rootline already has formatters and `cn` (same as `cx`). No `GENERIC_BN`, `genericName`, `expiry` |
| `layout.ts` | `lib/layout.ts` | Take | |
| `motionPref.ts` | `lib/motion-pref.ts` | Adapt | Merged; key `rootline-pause-motion` and value `"1"` kept; `useSaveData` kept |
| `reveal.ts`, `Reveal.tsx` | `lib/reveal.ts`, `components/Reveal.tsx` | Take | |
| `Motion.tsx` | `components/Motion.tsx` | Adapt | Keeps Rootline's `LazyMotion` (`m.`, not `motion.`) to hold bundle size; replaces the MotionConfig in AppShell |
| `SmoothScroll.tsx` + `lenis@1.3.27` | `components/SmoothScroll.tsx` | Adapt | Fine pointer only; off on crisis screens |
| `MotionToggle.tsx` | `components/MotionToggle.tsx` | Take | |
| Theme script, arm scripts | `app/[locale]/layout.tsx` | Take | |
| `usePointerDepth.ts` | `lib/usePointerDepth.ts` | Take | |

## Components

| Master piece | Target | Verdict | Why |
|---|---|---|---|
| `buttonStyles` | `globals.css` `.btn-*`, exported from `components/ui.tsx` | Adapt | Same recipe under the class names the screens already use |
| `ThemeToggle`, `DemoTag` | `components/Chrome.tsx` | Take | |
| `LangToggle`, `FamilyHeader`, `familyWidth`, `Wordmark` | none | Skip | `LocaleSwitcher` (5 languages) and `AppShell` already do this, including Back |
| `States.tsx` | `components/ui.tsx` | Adapt | Replaces `Loading` and `ErrorNote`; skeleton is static on crisis screens |
| `SeverityBadge` | `components/ui.tsx` `Pill` | Adapt | Pattern only: safe / caution / emergency / needs-check |
| `StripCard`, `DuplicateConnector`, demo data | none | Skip | Medicine |
| `Breeze`, `HeadBreeze` | `components/landing/Breeze.tsx` | Adapt | Tones harbour / dawn / dye with your colours |
| `shaders.ts`, `engine.ts`, `entity.ts`, `ClothWorld` | `components/world/` | Adapt | Shader untouched; colours and attribute names only; at most two contexts on phones |
| `CountUp` | `components/landing/CountUp.tsx` | Adapt | **Bug if ported as is:** it strips commas, so Spanish "50.000" counts to 50. Format per locale, add Arabic-Indic digits |
| `PharmacistLens` | `components/landing/DocumentLens.tsx` | Adapt | Shows extracted fields; "needs check" below the product's real floor **0.85** (`CONFIDENCE_FLOOR`), not 0.8 |
| `HeroDemo` | `components/landing/NoticeDemo.tsx` | Adapt | Invented notice, invented court, `DemoTag`, 5 languages |
| `DriftLine` | `components/landing/DriftLine.tsx` | Take | |
| `BrandMarquee` | `components/landing/RedFlagMarquee.tsx` | Adapt | Scam lines and truths; source links from `rules/scam.yaml` under the rows |
| `HowStory` | `components/landing/HowStory.tsx` | Adapt | Four Rootline steps |
| `KeypadDemo` | `components/landing/CallDemo.tsx` | Adapt | Rootline has no keypad call yet: labelled "Planned" (decision 1) |
| `TeamCarousel` | none | Skip | No people photos |
| `SathiMark`, `sathiGaze.ts` | `components/HelperMark.tsx`, `lib/helperGaze.ts` | Adapt | Ask page only |
| `SathiWorld` (chat) | `components/world/HelperWorld.tsx` | Adapt | `CHAT_CONFIG`; opaque panel so text keeps contrast |
| Draggable chat button, greeting bubble | none | Skip | Rootline has no chatbot |
| `CrowdBand`, `RollDoors` (Rootline) | `components/landing/` | Keep | Restyled |

## Phases (small commits on `local/master-design`)

1. Baseline: first-load JS (measured from network transfer; Next 16 prints none), Lighthouse, current test run.
2. Tokens, fonts, class migration, `contrast.md`.
3. Motion foundations and root wiring.
4. Shared UI, all screens, crisis screens still, with the `getAnimations().length === 0` test. This removes the emergency scale-in you approved on 2026-11-26.
5. World port and landing.
6. Ask companion.
7. All checks, RTL pass, screenshots, Lighthouse, rewrite `DESIGN.md` (it also lifts the "mesh backgrounds" and "no entrance animations" bans for the breeze and page-in).

## Decisions for the owner

1. **Reminder call.** No voice call or keypad reply exists in the backend. Default: show the demo labelled "Planned, not built yet". Alternative: drop it.
2. **Publishing `master_design.md`.** The GitHub repo is public. The file holds another product's source. Default: keep it out of git (local file only).
3. **README team line** says "Team Last_Call"; your prompt says individual entry. Default: leave README until you say.
4. **Performance.** The master scored 36 on a slow phone; the target is 70. Default: if it misses, cut in this order: pointer depth, second breeze, Lenis, count-up.

## Not verified yet

- Tint and line values, and the final contrast table, come in phase 2.
- `/review-animations` was not in my skill list; `improve-animations` is the nearest.
- New strings will be unreviewed translations, as the existing ones are.
