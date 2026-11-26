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

## Colour

| Token | Hex | Use |
|---|---|---|
| `--harbour` | #1D4E6B | primary actions, the root line, links |
| `--harbour-ink` | #123448 | pressed/hover states |
| `--paper` | #F3F6F5 | app canvas (cool, never cream) |
| `--surface` | #FFFFFF | sheets and panels |
| `--ink` | #101820 | body text |
| `--ink-soft` | #4A5A66 | secondary text (check AA on paper) |
| `--line` | #D5DEDD | borders, dividers |
| `--marigold` | #E0A526 | the single warm accent: "today", the next action, met-deadline highlight. Sparingly. |
| `--safe` | #2E7D5B | confirmed, verified, on track |
| `--caution` | #B26B00 | needs check, coming soon |
| `--danger` | #C62828 | Encounter Mode, Find My Family, true emergencies only |

**Dark mode:**
- canvas #0F1A20, surface #16242C, text #E6EEF0
- harbour lifts to #6FA8C8 for contrast
- marigold stays

Every text/background pair is checked for WCAG AA (4.5:1 body, 3:1 large text and UI). Record the results in `docs/design/contrast.md`. If a pair fails, adjust the shade, never the rule.

Colour never carries meaning alone. Every status also has an icon and a word.

## Type
- **Latin (en, es, ht):** a humanist sans with full Latin Extended support, e.g. Source Sans 3 or Atkinson Hyperlegible. Choose one and say why.
- **Bengali:** Noto Sans Bengali or Hind Siliguri. Test the conjuncts at 14px.
- **Arabic (RTL proof):** Noto Sans Arabic or IBM Plex Sans Arabic.
- Self-host and subset per locale. Use `font-display: swap` and no layout shift.
- **Scale:** 14 / 16 (body) / 18 / 22 / 28 / 36, on a 1.25 ratio. Line height 1.5 for body, 1.6 for Bengali and Arabic.
- Line length 45–75 characters. Sentence case everywhere. Numbers are tabular in tables and deadlines.

## Space, shape, depth
- Spacing scale: 4, 8, 12, 16, 24, 32, 48.
- **Radius by hierarchy, not one radius everywhere:**
  - chips and pills: full
  - inputs and buttons: 10
  - sheets and panels: 16
  - the emergency button: a circle
- **Elevation:** surfaces sit on the paper with a 1px `--line` border. Shadows only on things that float: bottom sheets, menus, toasts.
- Touch targets are at least 44×44.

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
- 150–220 ms ease-out for opening and confirming. No entrance animations on page load.
- One celebratory moment: the root line growing by one segment.
- `prefers-reduced-motion` turns all of it off.
- **Owner decision (2026-11-26):** signed-in screens use Motion (`motion/react`, formerly Framer Motion) for calm transitions: a 220 ms fade-and-rise when the screen changes and when sections appear, a 200 ms slide for the attorney case drawer, and a 180 ms scale-in for the emergency confirmation. The emergency hold, quick exit and the landing h1 stay instant.

## Landing page motion (the only exception to "no entrance animations")
The public landing page ("/") may use two adapted Skiper UI pieces from `vendor/`, and nothing else moves anywhere in the product.
- **Crowd band** (`CrowdCanvas`):
  - Open Peeps line-art people walking along the bottom of the hero, below the text, never behind it.
  - The root line is the ground they walk on and continues down the page.
  - A visible Pause/Play control (WCAG 2.2.2).
  - A still frame under reduced motion, when paused, or with Save-Data on.
  - It shows everyday people on a street. Never use flood / wave / influx / swarm language near it.
- **Rolling doors** (`RollLink`): three large display-type links (families, legal teams, employers) that roll on hover and keyboard focus.
  - Latin labels roll letter by letter.
  - Bangla and Arabic roll word by word, so their letter shapes are never broken.
  - Sentence case. Each door has a plain description under it.
- **Never** on signed-in screens, the emergency button, Encounter Mode, Find My Family, Survivor Safe Path, the attorney queue or the employer portal.
- **Credits:** Skiper UI (attribution required), the zadvorsky CodePen and Open Peeps (CC0), on /credits and in README.

## Anti-slop list (fail the review if any appear)
- gradient blobs, mesh backgrounds, glassmorphism
- identical rounded cards with the same soft grey shadow
- ALL-CAPS eyebrow labels above headings
- "→" appended to every button or link
- emoji used as icons
- monospace for small labels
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

## References
Collect 4–6 component references from the 21st.dev Magic MCP: a timeline, a queue table, a bottom sheet, a segmented control, an empty state and a stepper. Note in `docs/design/references.md` what we borrow from each (structure and behaviour only). Rebuild everything with these tokens. Never paste a third-party style wholesale.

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
