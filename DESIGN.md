# DESIGN.md: how Rootline looks, sounds and behaves

## The feeling
Rootline should feel like a calm, competent friend who happens to know the system. It should never feel like:
- a government form
- a generic SaaS dashboard
- an alarm going off

The one exception is a real emergency. Then it becomes unmistakably clear and fast.

A family member under stress should know within three seconds:
1. what's next
2. when it is
3. what to do

## Signature element: the root line
One continuous, slightly hand-drawn line (SVG path, 2px, round caps) that:
- runs down the left side of the case timeline (on the right side in RTL), connecting each event; finished events sit on the line, upcoming ones hang just off it
- joins the people on a case (immigrant, trusted contact, attorney) in the "Who's with me" view
- grows by one segment when a deadline is met or a case step is approved. This is the only celebratory motion in the product.

Use it with intent. It must not appear as a decorative background, a divider or a logo pattern.

## Colour (Rootline edition of the master design)

Since 2026-11-29 Rootline follows `docs/design/master_design.md` for look and motion, in Rootline's own colours.
Token **names** are the master's, so its components work unchanged. **Values** live in `frontend/app/globals.css`.

| Token | Means in Rootline | Light | Dark |
|---|---|---|---|
| paper / paper-raised / paper-sunk | page / cards and inputs / wells | #F3F6F5 / #FFFFFF / #E6ECEA | #0A141B / #101E27 / #071017 |
| ink / ink-soft / ink-faint | text / secondary / captions and input borders | #101820 / #3A4A55 / #5A6A74 | #E6EEF0 / #B2C1C8 / #8A9BA4 |
| rule / rule-strong | dividers / card edges | #DCE3E1 / #C2CDCA | #1B2B35 / #2A3E4A |
| neel (+hover, tint, on-neel) | **harbour blue**, the primary | #1D4E6B | #6FA8C8 |
| stitch | the root line's stitch | #5F8BA6 | #3D6A82 |
| dye / dye-deep | the dark harbour band | #0B2233 / #081A27 | #0E2635 / #0A1D29 |
| turmeric | **marigold**, the one warm accent: borders and icons only | #A86E0A | #E0A526 |
| red / amber / green (+tint, line) | severity only: emergency / caution / safe | #C62828 / #8A5300 / #246A4B | #F2877C / #F3A560 / #67C897 |
| red-fill / on-red | the emergency button, the same in both themes | #C62828 / #FFFFFF | same |

- Theme: device setting by default; `data-theme` overrides it (ThemeToggle: device, light, dark); print is always light. The landing page stays light unless the reader picks dark.
- Every pair is checked by `python scripts/contrast.py` (results in `docs/design/contrast.md`). Adjust the shade, never the rule.
- Colour never carries meaning alone: every status has an icon and a word.

## Type
| Role | Latin (en, es, ht) | Bangla | Arabic (RTL) |
|---|---|---|---|
| Body | Instrument Sans | Hind Siliguri | Noto Sans Arabic |
| Display (`.font-display`) | Schibsted Grotesk 600, tracking −0.035em | Anek Bangla 500, tracking 0 | Noto Sans Arabic 600, tracking 0 |

- Loaded with `next/font` (served from our own site), `latin-ext` included. No italics.
- Body text 18px. Line height 1.5; 1.6 for Bangla and Arabic. Big headings get `overflow-wrap: anywhere`.
- Landing sizes: hero h1 `clamp(40px, 4.8vw, 68px)`, section h2 `clamp(34px, 4.2vw, 54px)`. Numbers are tabular in tables and deadlines.

## Space, shape, depth, materials
- Tailwind's 4px scale. Container 1200px, reading column 760px. Landing rhythm `--section-y: clamp(64px, 9vw, 112px)`.
- Radius: cards and buttons 10px, big cards 20px, chips full, the hero cloth 28px.
- `shadow-soft` on resting cards, `shadow-lift` on floating things. Solid sticky top bar, no blur.
- Touch targets at least 44px; primary buttons 56px.
- Materials:
  - **Root line and stitch** (`.stitch-x`, `.stitch-y`): the signature.
  - **`.doc-paper`**: the scanned notice (ruled paper, folded corner), wherever a document is shown.
  - **`.dyed-cloth`**: one hero object per page. **`.dyed-band`**: one dark section per page.

## Components (the ones that define the product)
- **Next-up card** (immigrant home)
  - shows one thing: what, when (relative and absolute), where, and the primary action
  - a marigold edge if it's within 7 days
- **Deadline pill:** relative time plus date, with a caution colour under 7 days. It's tappable and shows the rule and source.
- **Document chip:** a thumbnail, the type, and a "needs check" badge for fields awaiting confirmation.
- **Field row with confidence:** the extracted value, then the source crop on tap, then confirm or edit.
- **Risk badge** (attorney queue): the score as a number, plus factor chips (days, detention, missing evidence, language). Never a bare colour.
- **Verdict panel** (Scam Shield): a plain headline ("Likely a scam", "Couldn't verify", "Matches official listing"), then the reasons, each with its source link.
- **Diff view** (translation, pre-flight): side by side, with changed tokens underlined in caution. Pronoun and number changes get an icon.
- **Emergency button:** a fixed circle on the immigrant home, in `--danger`, labelled in words. Press and hold for 1 second to avoid accidental taps, with a visible progress ring.
- **Rights card** (Encounter Mode): full screen, large type, high contrast, a swipe for the next point, a source and version footer.
- **Bottom sheet:** used for confirmations on mobile instead of modals.
- **Quick exit:** a persistent small button plus the Esc key in Survivor Safe Path. It replaces history.

## Screens that must be excellent
1. **Immigrant home:** the next-up card, a short timeline with the root line, "my documents", and the emergency button.
2. **Scan result:** the extracted fields with confidence, confirm, and the reminders created.
3. **Scam Shield verdict.**
4. **Filing Pre-flight report:** a pass/fix list and the mismatch diff.
5. **Attorney queue:** a dense but calm table, keyboard first, with a case drawer showing the cited summary.
6. **Encounter Mode** and the **emergency sent** confirmation.
7. **Remittance Saver calculator.**
8. **Employer permit radar.**

## Writing
- Plain words at a 6th–8th grade reading level, in every locale.
- Buttons are verbs: "Scan notice", "Check this message", "Send to my lawyer".
- The same action keeps the same name throughout ("Approve", then "Approved").
- Errors say what happened and how to fix it ("We couldn't read the date. Type it in, or retake the photo in brighter light.").
- Empty states invite action ("No notices yet. Scan your first one and we'll set reminders.").
- No legal advice voice. Where judgement is needed: "Ask your representative", with a button that does it.
- Translations are reviewed by a fluent speaker before launch. Mark each locale's review status in `messages/README.md`.

## Motion

**Rules**
1. The server renders the finished state. Content never waits for motion.
2. `html.motion-ok` is set before first paint unless the reader asked for reduced motion or pressed "Pause motion" (key `rootline-pause-motion`). Every animation is gated on it.
3. Anything that moves for more than 5 seconds has a pause.
4. Transform and opacity only. Stop work off screen.
5. **Crisis screens are still:** emergency, rights card (`/encounter`), Find My Family (`/family`), private space (`/safe`) and the emergency confirmation. No animation, reveal, smooth scroll or light. Quick exit stays instant. Tested in `e2e/motion.spec.ts`.

**Values:** spring 420 / 38 / 0.9 (`SPRING`); easing `cubic-bezier(0.22, 1, 0.36, 1)`; press 0.97 in 140–180ms; reveal 480–620ms with a 24px rise; page change 260ms fade.

| Effect | File (under `frontend/`) |
|---|---|
| Scroll reveal | `lib/reveal.ts`, `components/Reveal.tsx` |
| Smooth wheel scroll (fine pointer only) | `components/SmoothScroll.tsx` |
| Pause switch | `lib/motion-pref.ts`, `components/MotionToggle.tsx` |
| Slow light (WebGL, phones included at the owner's request) | `components/world/`, `components/landing/Breeze.tsx` |
| Floating landing bar (native popover menu on phones) | `components/landing/LandingNav.tsx` |
| Video hero (poster until a video is in `public/hero/`), word pull-up | `components/landing/VideoHero.tsx`, `HeroVideo.tsx`, `WordsPullUp.tsx` |
| Notice moment and document lens | `components/landing/NoticeDemo.tsx` |
| Headline depth | `components/landing/DriftLine.tsx`, `lib/usePointerDepth.ts` |
| Count-up figures: once, fixed width (locale-aware) | `components/landing/CountUp.tsx` |
| Scroll-to-expand media (follows normal scrolling) | `components/landing/ScrollExpand.tsx` |
| Signed-in screens: drifting light, rising sections, card spotlight (never on crisis screens) | `app/globals.css`, `components/AppShell.tsx` |
| Red-flag marquee | `components/landing/RedFlagMarquee.tsx` |
| From photo to lawyer | `components/landing/HowStory.tsx` |
| Reminder call, labelled "Planned" | `components/landing/CallDemo.tsx` |
| Crowd band and rolling doors | `components/landing/CrowdBand.tsx`, `RollDoors.tsx` |
| Help chat and face button (tap: chat; hold 1 s: emergency, turns red) | `components/chat/`, `components/HelperMark.tsx`, `components/EmergencyButton.tsx` |
| Root line growth (the one celebration) | `components/RootLine.tsx` |

Owner decision (2026-11-29): the breeze stays behind the landing sections. In the dark theme its colours sit close to the paper, so it reads as a glow rather than patches.

## Anti-slop list (fail the review if any appear)
- gradient blobs, mesh backgrounds (the slow breeze light above is the one exception), glassmorphism
- identical rounded cards with the same soft grey shadow
- ALL-CAPS eyebrow labels above headings
- "→" appended to every button or link
- emoji used as icons
- monospace for small labels
- foil, neon glow, sparkle "AI" icons, robot mascots
- one accented word in a headline
- fake testimonials, invented logos, invented stats
- stock photos of people; illustrations of identifiable people (the generic Open Peeps line art in the landing crowd is the one allowed illustration of people)
- a cream or beige canvas; a terracotta accent
- dark-mode-only design

Icons come from one consistent set (e.g. Lucide), at 1.5px stroke, always paired with a label on primary actions.

## Internationalisation and RTL
- Use logical CSS properties throughout (`margin-inline-start`, `inset-inline-end`).
- Mirror icons that imply direction. Don't mirror numbers, the clock or media controls.
- Format dates, numbers and currency with `Intl` per locale.
- Test long strings: Bengali and Haitian Creole run 20–35% longer than English. No truncation of critical text (dates, names, actions).

## Accessibility
- Lighthouse Accessibility 100 on the immigrant home and emergency screens.
- Visible focus rings (2px harbour plus a 2px offset).
- Keyboard paths everywhere, and a skip link.
- Screen-reader labels in every locale. Live regions for scan results and emergency status.
- No time limits on forms, except the deliberate 1-second hold on the emergency button.

## Quality checklist (master design, section 12)
- No glass, neon, 3D blobs or emoji icons. Gradients only as material (cloth, video overlay) and the breeze.
- One accent and one primary action per screen.
- No fake numbers or testimonials. Anything not built is labelled "Planned".
- Every user-facing string is in a locale file (en, es, bn, ht, ar).
- Check at 390×844 and 1440×900, light and dark, motion on and paused (`docs/design/review/master-design/`).
- Contrast AA everywhere, body 7:1 where possible.

## References
Collect 4–6 component references from the 21st.dev Magic MCP. See `docs/design/references.md`. What was taken from the master design and what was left is in `docs/design/ADOPTION.md`.

---

## Review decisions (Stage 1, 2026-11-26)

Design-plan review in the style of gstack `/plan-design-review`, run by hand against this file, `docs/design/preview.html` rendered in Edge at 1280 px and 390 px in light and dark, and the Taste Skill pre-flight. Every dimension had to reach 8/10.

| Dimension | First pass | What was wrong | Fix | Now |
|---|---|---|---|---|
| Colour and contrast | 5 | `--caution` #B26B00 was 3.87:1 on paper; the marigold edge was 2.19:1 on white | `--caution` → #9A5D00; new `--marigold-edge` #B98310; new `--line-strong` for input borders; dark status colours. `scripts/contrast.py` now passes all 36 pairs | 9 |
| Responsive (390 px) | 6 | Phone mockups pushed the page wider than a 390 px screen | Flex sizing fixed; measured scroll width = client width at 390 px | 9 |
| Hierarchy (three-second test) | 8 | None. Next-up card answers what, when (relative and absolute), where, and the action | Added the consequence line ("If you miss it...") from REMIND's rule | 9 |
| Signature element | 7 | Root line spec didn't say how to stay hand-drawn yet stable | Fixed-seed wobble, dotted future segment, growth only on met/approved; documented in `docs/design/direction.md` | 9 |
| Typography and scripts | 8 | Font choice wasn't made | Source Sans 3 / Noto Sans Bengali / Noto Sans Arabic chosen with reasons; conjuncts verified at 14 px | 9 |
| RTL | 8 | None structural | Arabic home mockup built only with logical properties; the root line and marigold edge move to the right with no extra code | 9 |
| Emergency clarity | 8 | Press-and-hold had no non-pointer path | Space/Enter hold works the same way; progress ring; "Hold 1 second" hint in words | 9 |
| Attorney queue density | 8 | Factors were described, not shown | Score + factor chips with points; J/K/A working in the mockup; audit line after a decision | 9 |
| Anti-slop | 9 | None found: no gradients, glass, eyebrows, emoji icons, arrows on buttons, mono labels, cream canvas or invented stats | Zero em-dashes in UI copy (Taste Skill rule adopted) | 9 |
| Motion | 9 | None | Only the root line moves; off under reduced motion | 9 |

### Decisions and conflicts
- **Encounter Mode is not mocked yet, on purpose.** Its text must come from a vetted, versioned file in `content/`. Mocking it with placeholder rights text risks that text surviving into the build. The "emergency sent" screen stands in for the emergency mockup in Stage 1; the rights card is built in Stage 3 from the vetted file.
- **Taste Skill vs this file.** The skill discourages Lucide and hand-drawn SVG and wants real photography. This file names Lucide, requires the hand-drawn root line, and bans photos of people. This file wins (CLAUDE.md).
- **Phone and desktop frames** in the preview are plain 1 px outlines, no glass or device chrome, matching the README rule for the hero image.
- The preview loads fonts from Google Fonts and icons from unpkg for convenience. The app self-hosts both.
