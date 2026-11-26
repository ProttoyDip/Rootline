# Rootline: landing page motion (Crowd + Rolling doors), the Claude Code prompt

Paste everything inside the box into Claude Code from the Rootline repo root.
- **Files it needs:** `vendor/crowd-canvas.tsx`, `vendor/text-roll.tsx`, `vendor/assets/peeps/all-peeps.png`, and the kit files (DESIGN.md, SKILLS.md, BUILD.md).
- **When to use it:** in a full build, as its own step after Stage 4. In the 60-minute ZTL final, Master Prompt 4 includes a short version, capped at 4 minutes.

```
Hi Claude. Rootline needs a public landing page that feels human from the first second. I have two
motion pieces I'd like to use, adapted from Skiper UI and already cleaned up for us in vendor/:

1. CrowdCanvas (vendor/crowd-canvas.tsx): a slow crowd of hand-drawn Open Peeps walking along the
   bottom of the hero. It says "this is for people", without photos and without anyone being
   identifiable.
2. RollLink (vendor/text-roll.tsx): big links whose label rolls letter by letter on hover and
   keyboard focus. We'll use it for the three "doors" into Rootline: families, legal teams, and
   employers.

Read DESIGN.md, SKILLS.md and BUILD.md first. DESIGN.md wins over anything here or in a skill.

1. WHY THESE, AND WHERE THEY MAY APPEAR
Motion is allowed in exactly two places, both on the public landing page ("/"):
- the crowd band in the hero
- the three doors (and, optionally, the 3-4 main footer links)
Nowhere else. Never on any signed-in screen; the emergency button, Encounter Mode or Find My
Family; Survivor Safe Path (quick exit must stay instant and discreet); the attorney queue or the
employer portal. These people may be scared. Inside the product, calm beats clever.

How we talk about the crowd matters. It's everyday people going about their lives on a city
street, not a "crowd at a border": never pair it with words like flood, wave, influx, swarm or
horde, and no headline that turns people into a statistic.

2. SETUP
- Copy vendor/crowd-canvas.tsx and vendor/text-roll.tsx into src/components/ui/. Keep their
  attribution headers.
- If src/lib/utils.ts doesn't export cn yet, add it (clsx + tailwind-merge, or re-export the
  existing class helper).
- Add gsap (core only, no plugins). Motion 12 is already in the stack, so import from
  "motion/react", never "framer-motion".
- The sprite: convert vendor/assets/peeps/all-peeps.png to public/images/peeps/all-peeps.webp
  (lossless or quality 90; it's line art). Check that the width divides evenly by the people across
  and the height by the people down, and pass the real rows and cols if they aren't 15 and 7. Keep
  the PNG out of public/ if the WebP looks right.
- Don't use the original Skiper39 wrapper: no "Croud Canvas" label, no uppercase eyebrow, no
  gradient line, no w-screen.
- Don't use the Skiper58 list styles: no backdrop-blur, no "[0]" labels, no ALL-CAPS, no
  font-extrabold tracking-tight.

Skills (exact names from SKILLS.md): /gsap-react and /gsap-performance for the crowd;
/ecc:motion-patterns and /review-animations for the roll; /hallmark to build the page, then
/impeccable critique and /impeccable animate (motion review only); /design-taste-frontend against
the anti-slop list; /ecc:frontend-a11y; gstack /browse to look at it, gstack /design-review to fix it.

3. THE HERO
Layout, top to bottom, on the paper surface:
- The language switcher, visible in the header.
- An h1 in plain words. Write it in DESIGN.md's voice and propose 3 options for me to pick from.
  Something like "Your dates, your papers and your people, in one safe place." No accented word,
  no eyebrow label.
- One supporting sentence, then two buttons: "Get started" (to the immigrant portal) and
  "I help immigrants" (to the legal/nonprofit sign-in).
- The crowd band, BELOW the text, never behind it: height clamp(160px, 30vh, 300px); reserve the
  height up front so nothing shifts (CLS 0); CrowdCanvas with density about 0.6 (the component
  halves it on phones).
- The root line (our signature, DESIGN.md) is the ground the people walk on: a 2px harbour line
  along the bottom of the band. It continues down the page as the spine of the "How Rootline
  helps" section. One line, used with intent: everyone walks on the same line.
- A visible Pause/Play button in the band's bottom corner (inline-end, so it flips in Arabic):
  44px, with a label in every locale. It sets the site-wide "Pause motion" preference
  (localStorage), which also stops the roll. Required because the crowd moves for more than
  5 seconds (WCAG 2.2.2).

Loading and performance:
- Load CrowdCanvas with next/dynamic (ssr: false), only on "/". The h1 is the LCP element and
  must not wait for gsap or the sprite.
- Until the canvas is ready, and when the reader has Save-Data on, show a static still of the
  crowd: public/images/peeps/crowd-still.webp, captured from a paused frame with gstack /browse.
  Same box, no layout shift. Reduced motion shows the still frame too (the component already
  handles this).
- Budget: landing JS grows by 35 KB gzip at most; LCP no worse than without the crowd; no
  animation frames while the band is off screen, the tab is hidden, or motion is paused. Prove the
  last one in the DevTools performance panel.

Dark mode: first try `dark:invert-[0.9]` on the canvas and the still image (light lines, dark
fills). If it looks muddy, keep the hero band light in both themes. DESIGN.md allows a light band.
Show me both screenshots.

4. THE DOORS
A section under the hero with an h2 like "Who is Rootline for?" (sentence case), then three
RollLinks stacked as large display-type links. Each has a plain one-line description UNDER it,
not inside the roll:
- For families: "Never miss a date, spot scams, keep your papers safe."
- For legal teams and nonprofits: "See which case needs you today, with every fact cited."
- For employers: "Hear about permit gaps early and hire for real skills."
Write the final copy in all five locales.

Each door is a real link to that portal's entry, with a visible focus ring, a 44px+ target, and the
description tied to the link with aria-describedby.

The roll: hover or keyboard focus only (touch screens have no hover, so on phones these are plain
big links). Latin labels roll letter by letter; Bangla and Arabic roll word by word (splitting
those scripts into letters breaks their shapes). Check all five locales. Overflow is hidden for the
roll, so give the display type enough line height and a little padding that Bangla vowel signs and
Arabic marks are never clipped; check at 390px. `still` follows the "Pause motion" preference.
Reduced motion disables the roll. Optional: reuse RollLink for the 3-4 main footer links. Nothing else.

5. CREDITS (REQUIRED)
Skiper UI's free components require attribution, so add a /credits page (linked from the footer)
listing Skiper UI (skiper-ui.com), Skiper 39 and Skiper 58; the CodePen by zadvorsky that Skiper 39
builds on; and Open Peeps by Pablo Stanley (CC0). Add the same three lines in README
"Team and acknowledgements".

6. TESTS AND CHECKS
- Playwright: "/" renders the h1 before the canvas. Pressing Pause stops drawing (two canvas
  snapshots 500ms apart are identical). prefers-reduced-motion shows the still frame. Tabbing to
  each door shows the focus ring and its accessible name is the plain label (not letters). The
  Arabic landing is right-to-left with the pause button on the left. Bangla door labels are not
  clipped (screenshot compare).
- axe: no violations on "/". Lighthouse Accessibility 100 and Performance no worse than before.
- Screenshots at 390px and 1440px, light and dark, en and ar, in docs/design/review/.

7. DONE MEANS
- The landing page has the crowd band, the root-line ground, the pause control and the three
  rolling doors. Motion appears nowhere else.
- Every check above passes. /credits and README credit Skiper UI, the CodePen and Open Peeps.
- Committed locally as ProttoyDip <152083828+ProttoyDip@users.noreply.github.com>, with no
  co-author or AI lines. No push and no deploy until I say "ship it".
- Tell me in three lines what you chose for the h1, how dark mode came out, and the landing JS
  size before and after.
```
