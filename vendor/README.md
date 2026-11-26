# vendor/: borrowed components, adapted for Rootline

These are starting points, already cleaned up for Rootline. Copy them into the frontend's components. Both were type-checked and linted inside a Next.js 15 + Motion 12 + Tailwind 4 project.

| File | What it is | Original | Licence / credit |
|---|---|---|---|
| `crowd-canvas.tsx` | A slow crowd of hand-drawn people walking along the bottom of the landing hero | Skiper UI "Skiper 39" by @gurvinder-singh02, inspired by codepen.io/zadvorsky/pen/xxwbBQV | Skiper UI free components require attribution. Credit in README and on /credits. |
| `text-roll.tsx` | `RollLink`: big links whose label rolls letter by letter on hover and focus | Skiper UI "Skiper 58" | Same: attribution to Skiper UI. |
| `assets/peeps/all-peeps.png` | The Open Peeps sprite sheet the crowd draws from (15 people across, 7 down) | Open Peeps by Pablo Stanley, openpeeps.com | CC0 (public domain). Credit is optional; we give it anyway. |

## New dependency
`gsap` (core only, no plugins), for the crowd. Motion, for the roll.
