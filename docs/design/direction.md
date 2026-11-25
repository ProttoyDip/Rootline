# Design direction

The output of the Stage 1 design steps. `/ecc:frontend-design-direction` and gstack `/design-consultation` aren't installed on this machine, so the direction was set by hand from DESIGN.md and checked with the Taste Skill (`/design-taste-frontend`). DESIGN.md wins on any conflict.

## Design read
Trust-first, accessibility-critical product UI for a stressed parent on a cheap Android phone, and for an attorney or caseworker scanning 200 cases on a laptop. Calm and plain, closer to a well-made banking or transit app than to a startup landing page. Low motion. Built on DESIGN.md tokens, with shadcn/ui primitives restyled in Stage 2.

| Dial | Immigrant portal | Attorney queue | Why |
|---|---|---|---|
| Variance | 3 | 3 | Predictable layouts lower stress. The root line is the one expressive element. |
| Motion | 2 | 2 | Only the root line grows. Everything else is a 150-220 ms state change. |
| Density | 4 | 7 | One thing at a time on the phone; a dense, calm table on the desktop. |

## Typefaces
| Script | Choice | Why |
|---|---|---|
| Latin (en, es, ht) | **Source Sans 3** | Full Latin Extended (Haitian Creole è, ò and Spanish ñ, ¿ render natively), real tabular figures for dates and money, 8 weights, humanist shapes that stay readable at 14 px on low-DPI Android screens. Atkinson Hyperlegible was the other candidate; it has fewer weights and narrower Latin Extended coverage. |
| Bengali (bn) | **Noto Sans Bengali** | The most complete conjunct coverage (ক্ষ, ন্ত্র, স্ক্র render correctly at 14 px). Hind Siliguri drops some rarer conjuncts. |
| Arabic (ar) | **Noto Sans Arabic** | UI-tuned, matching metrics with Noto Sans Bengali, clear at small sizes. |

The app self-hosts and subsets each font per locale with `next/font` and `font-display: swap`. The preview page loads them from Google Fonts only for convenience.

Scale (1.25 ratio): 14 / 16 / 18 / 22 / 28 / 36. Body line height 1.5; Bengali and Arabic 1.6. Tabular numbers in tables and deadlines.

## Colour
DESIGN.md tokens, with three shade additions so every pair passes AA (see `contrast.md`):
- `--caution` light #B26B00 → **#9A5D00** (the original is 3.87:1 on paper).
- **`--marigold-edge` #B98310** for the "within 7 days" edge on light surfaces (marigold itself is 2.19:1 on white). Marigold #E0A526 stays for filled chips with ink text.
- **`--line-strong` #7A8A94** (dark #6E808B) for input borders. `--line` stays for decorative dividers.
- Dark mode adds lifted status colours (safe #5FBF92, caution #E2A24A, danger text #FF6B66). The emergency fill stays #C62828 with white text in both modes.

## The root line
- A single SVG path, 2 px, round caps, `--harbour`. A gentle hand-drawn wobble from a fixed seed, so it looks drawn but is identical on every render (no random jitter between visits).
- Timeline: runs down the inline-start edge (left in LTR, right in RTL). Done events sit on the line as filled nodes; upcoming ones hang just off it with an open node and a short tick.
- "Who's with me": the same line joins the person, their trusted contact and their attorney.
- Growth: when a deadline is met or a step is approved, one segment draws in over 600 ms (`stroke-dashoffset`). Off under `prefers-reduced-motion`.
- Never a background, divider or logo pattern. The wordmark is plain type.

## Icons
Lucide at 1.5 px stroke, always with a word on primary actions. (The Taste Skill prefers Phosphor; DESIGN.md names Lucide, so DESIGN.md wins.) Directional icons mirror in RTL; clocks, numbers and media controls don't.

## Copy rules adopted from the Taste Skill
- No em-dash in UI copy.
- No eyebrow labels, no section numbering, no decorative status dots. A dot only for real state, and always with a word.
- Labels above inputs; never placeholder-as-label.

## What we deliberately did not take
- The Taste Skill's "real images in every hero" rule. DESIGN.md forbids stock photos and illustrations of people, and Rootline is a tool, not a landing page. The README hero uses real screenshots of the product instead.
- Glass, gradients and motion-for-show of any kind.
