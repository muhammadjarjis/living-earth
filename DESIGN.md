# Living Earth — DESIGN.md

Direction **A "Sunline"**, plus the **largest-quake callout** from direction C.
Status: approved direction (Sunline), 2026-12-05.
Used by Task 7 (globe), Task 8 (hero and fallbacks) and Task 9 (credits).

## 1. Concept

A photographic Earth from NASA imagery, lit by **the real sun at the moment the page opens**. The
day–night line is where it actually is, so "right now" is a fact, not a slogan. Live data sits on top:
earthquakes as rings, fires as glowing points. Everything else stays quiet and dark.

Rules that follow from it:
- The data is the only saturated colour on screen. Chrome is near-black, warm white and grey.
- Never imply more than the data says: no fake satellites, no decorative "data" particles, no
  invented arcs. Stars are the only decoration.
- Anti-goals (spec §2): no stock globe-library look, no Inter, no purple or blue–purple gradients, no
  card stacks, no icon-above-every-heading, no agency logos.

## 2. Colour tokens

Defined in `app/globals.css` as CSS variables and Tailwind colours (`bg-background`, `text-muted`,
`text-quake`, …). Use tokens, never raw hex, in components. Shader constants use the same hex.

| Token | Hex | Role | Contrast vs `#05070B` |
|---|---|---|---|
| `--background` | `#05070B` | page and space | — |
| `--foreground` | `#F3EFE7` | headline, counter, body | 17.6:1 |
| `--muted` | `#A9B3C1` | status, legend, labels | 9.5:1 |
| `--scrim` | `#0B1220` @ 85% | behind text that overlaps the globe | worst case (over white): `--muted` 5.8:1, `--foreground` 10.6:1 |
| `--quake` | `#FF6A5A` | quake rings, quake swatch | 7.2:1 |
| `--fire` | `#FFB547` | fire points, fire swatch | 11.5:1 |
| `--live` | `#6FE3B4` | live dot only | 12.8:1 |
| `--atmosphere` | `#7DB7FF` | atmosphere rim and glow (one hue) | decorative |
| `--city-lights` | `#9FB3CC` | tint of night lights in the shader | decorative |
| stars | `#FFFFFF` α 0.25–0.7 | star points | decorative |

Contrast rules (target Lighthouse a11y ≥ 95):
- All text above passes WCAG AA, most passes AAA, **on the background**.
- **Text must not sit on the lit globe without the scrim.** White on sunlit land is ~3.2:1 (fails).
  On mobile, where text and globe can overlap, put text on `--scrim`.
- Quake and fire are told apart by **shape** (ring vs filled dot) and legend text, not only by colour
  (red vs amber is weak for colour-blind users).

## 3. Typography

All OFL, committed in `app/fonts/<family>/` with `OFL.txt`, loaded with `next/font/local`
(no network at build). Latin subset only (copy is English).

| Role | Font | Tailwind | Fallback |
|---|---|---|---|
| Display (headline only) | Instrument Serif 400 | `font-display` | Georgia, "Times New Roman", serif |
| Body and UI | Hanken Grotesk (variable 100–900) | `font-sans` | system-ui, -apple-system, "Segoe UI", Roboto, sans-serif |
| Numbers, labels, wordmark | JetBrains Mono (variable 100–800) | `font-mono` | ui-monospace, "SF Mono", Menlo, Consolas, monospace |

Scale:
| Element | Font | Size | Line height | Notes |
|---|---|---|---|---|
| Headline `Earth, right now.` | display 400 | `clamp(3rem, 6vw + 1rem, 7.5rem)` | 0.95 | tracking −0.01em; break after the comma on all sizes |
| Counter (`formatCounter` text) | mono 500 | `clamp(1rem, 0.6vw + 0.8rem, 1.25rem)` | 1.4 | `tabular-nums`, text exactly as `formatCounter` returns |
| Status `updated 4 min ago` | sans 400 | 0.875rem | 1.5 | `--muted` |
| Wordmark `LIVING EARTH` | mono 500 | 0.75rem | 1 | uppercase, tracking 0.14em |
| Legend, credits line | sans 400 | 0.875rem | 1.5 | `--muted` |
| Callout | mono 400 | 0.8125rem | 1.45 | see §6 |
| Body (footer) | sans 400 | 1rem | 1.6 | max 68ch |

Never below 12 px. No other fonts.

## 4. Layout

Hero is `min-height: 100svh` (at least 640 px). The globe canvas sits behind the text in a square box
sized to the globe (box = diameter / 0.82, see `.globe-box` in `app/globals.css`), not full-bleed: stars
show only inside that box.
Text is real DOM, never drawn in the canvas.

Desktop (≥ 1024 px): text column on the left (left padding `clamp(24px, 5vw, 80px)`, max 34rem);
globe centre at 64% x / 52% y, diameter `min(78svh, 58vw)`. A dark left-to-right scrim
(`--background` → transparent, over the left 45%) keeps text readable if the globe drifts close.

```
┌────────────────────────────────────────────────────────┐
│ LIVING EARTH                           ● LIVE   [❚❚]   │
│                       ·          .            ·        │
│                            ╭───────────╮               │
│  Earth,                 ╭─  ░░▓▓▓▓▓    ─╮      .       │
│  right now.            │  ░▓▓▓◎▓▓▓▓──┼── M6.1 · 10 km │
│                        │  ░▓▓▓▓▓  ✶ ░░  │   deep · 3 h  │
│  1,204 fires · 37 quakes╰─ ░░▓▓▓✶✶░   ─╯               │
│  in the last 24h           ╰───────────╯               │
│  updated 4 min ago          (real day–night line)      │
│  ◯ Earthquake · size = magnitude                       │
│  ● Active fire · size = fire power (FRP)               │
│  Data: USGS · NASA FIRMS · Imagery: NASA  ↓ Data & credits
└────────────────────────────────────────────────────────┘
```

Tablet (768–1023 px): like mobile, globe diameter 90vw.

Mobile (< 768 px): text on top, globe below, diameter 120vw, centred x, centre at ~78svh so the
bottom is cropped. Legend sits on `--scrim` at the bottom. The callout becomes plain text.

```
┌──────────────────────┐
│ LIVING EARTH ●LIVE ❚❚ │
│ Earth,               │
│ right now.           │
│ 1,204 fires · 37     │
│ quakes in the last   │
│ 24h                  │
│ updated 4 min ago    │
│ Largest: M6.1 ·      │
│ 10 km deep · 3 h ago │
│ 112 km SW of …       │
│    ╭───────────╮     │
│  ╭─ ░▓▓▓◎▓▓▓  ─╮     │  globe ~120% width,
│ │ ░▓▓▓ ✶✶ ▓░    │    │  cropped at the bottom
│ ◯ quake   ● fire   ↓ │
└──────────────────────┘
```

Top bar: wordmark left; live indicator and the pause button right, on a `--scrim` pill (the globe can be
zoomed in under it). Touch targets ≥ 44×44 px. The text layer lets pointer input through to the globe;
only buttons, links and content-width text blocks take it.
Scroll cue: `↓ Data & credits`, links to `#credits` (v1 has no story section yet).

## 5. Globe (Task 7)

Scene
- Camera FOV 35°. Globe radius 1. **The camera orbits; the Earth does not rotate**, so the
  day–night line stays geographically correct while the view turns.
- Default view on load: centred 35° east of the sub-solar longitude (the afternoon side, with the
  evening terminator in view on the right), latitude 15° N.
- `OrbitControls`: rotate on drag, no pan, zoom 1.6–4.0 radii; damping 0.08. Start at 4.0 radii (the
  globe fills ~82% of its square box). Touch: `touch-action: pan-y`, so a vertical one-finger drag
  scrolls the page; horizontal drags rotate, pinch zooms.
  Mouse wheel: a plain wheel scrolls the page; zoom needs Ctrl/⌘ + wheel (a trackpad pinch sends
  that). A legend line `Drag to rotate · Ctrl/⌘ + scroll to zoom` shows for fine pointers only.

Sun
- Sun direction = `latLonToVector3(declination, subsolarLon, 1)` from the current UTC time;
  recompute once a minute. Declination ≈ −23.44° · cos(360°/365 · (dayOfYear + 10));
  sub-solar longitude = −15° · (UTC hours − 12) (equation of time optional, < 4° error).
  Put it in a pure, tested function.

Earth shader (`Earth.tsx`)
- Day texture: sRGB colour space. Night texture: grayscale, used as a mask (no colour space).
- `lit = smoothstep(-0.12, 0.18, dot(N, S))`; day = albedo · (0.06 + max(dot(N, S), 0));
  night = `--city-lights` · pow(nightMask, 1.4) · 1.2 · (1 − lit). Output day · lit + night.
- Thin front rim: `--atmosphere` · pow(1 − dot(N, V), 3) · 0.6, stronger on the lit side.

Atmosphere (`Atmosphere.tsx`)
- Back-side sphere, radius 1.025, additive, no depth write.
  Intensity = pow(0.72 − dot(N, V), 3), colour `--atmosphere`, fades on the night side to 25%.

Stars
- ~2,000 procedural points (seeded), size 0.5–1.5 px, opacity 0.25–0.7, no twinkle. No asset.

Points (`PointLayer.tsx`, one `InstancedMesh` per layer, additive, `depthWrite: false`)
- Quake ring (thin annulus, faces outward), colour `--quake`.
  Size (radius units) = clamp(0.006 · 1.6^(mag − 2.5), 0.006, 0.06): M2.5 → 0.006, M5 → 0.019, M7 → 0.050.
- Fire point (soft disc), colour `--fire`.
  Size = clamp(0.003 + 0.0009 · √FRP, 0.003, 0.012).
- Points on the far side are hidden by the globe's depth.
- Caps: full ≤ 4,000 fires (server cap), lite ≤ 1,000 highest-FRP fires.

## 6. Largest-quake callout (from direction C)

- Pick the quake with the highest `mag` in the current data; ties → newest `time`. Hide the callout
  when quakes are `unavailable` or the list is empty.
- Marker: the normal quake ring plus a second ring at 1.6× in `--foreground` at 50%.
- Text (mono, `--foreground`; second line `--muted`):
  - line 1: `M6.1 · 10 km deep · 3 h ago` — `mag` to 1 decimal, `depthKm` rounded, age with `timeAgo`.
  - line 2: `place` exactly as USGS gives it.
- Desktop: label offset (+48 px, −32 px) from the marker's screen position, 1 px leader line in
  `--muted`, label on `--scrim` with a 1 px border `rgb(243 239 231 / 0.16)`, padding 8 × 12 px.
  When the marker turns to the far side (dot(normal, view) < 0.15), fade the label and line out (200 ms).
  If the label would cross the hero's right edge, it flips to the left of the marker (−48 px); it is
  then kept 8 px inside the hero on every side.
- Mobile: no leader line; the same text as a block under the counter, prefixed `Largest:`.
- Always in the DOM for screen readers, e.g. "Largest earthquake in the last 24 hours: magnitude 6.1,
  10 km deep, 3 h ago, 112 km SW of …". The label is not focusable on its own.

## 7. Motion

Tokens: `--ease-out: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)`;
durations 200 / 400 / 800 / 1600 ms. Animate only opacity and transform in the DOM.

| Element | Full | Lite | Reduced motion |
|---|---|---|---|
| Intro | stars fade in (400 ms); the terminator sweeps from full night to the real position (1600 ms, ease-out); headline rises 12 px + fades (600 ms, starts at 100 ms, so LCP is not held back) | globe fades in (400 ms); headline rise as in full (CSS only knows reduced motion) | no sweep, no rise; content shown at once |
| Rotation | camera orbit 1 turn / 120 s; stops on drag; resumes after 4 s idle with a 1.2 s ease-in | none (plan) | none |
| Quake pulse | ring grows r → 3r and fades, 2.4 s ease-out, random phase; **only quakes < 6 h old**; older rings stay still | none | none |
| Fire flicker | brightness 0.75–1.0, per-point noise, 0.8–1.6 s period | none | none |
| Counter | counts up once (800 ms); later updates switch at once (no cross-fade in v1) | same | number shown at once |
| Callout | fades with visibility (200 ms) | same | instant |

- **Pause button** (WCAG 2.2.2) in full mode: 44×44 px, label "Pause rotation" with `aria-pressed`
  (the pressed state says it is paused; the label does not change, so the state is not said twice). Pauses rotation, pulse and flicker. Focus ring 2 px `--foreground`, offset 2 px.
- `chooseRenderMode` maps reduced motion to `lite`; the hero also checks
  `prefers-reduced-motion` for its own DOM motion (CSS `@media (prefers-reduced-motion: reduce)`).

## 8. States and copy (Task 8)

- Counter: exactly `formatCounter(...)`, e.g. `1,204 fires · 37 quakes in the last 24h`.
- Status: `updated 4 min ago`, from **`fetchedAt`** via `timeAgo` (not from `status`: the server can
  serve old data with 200).
- `stale`: old count plus `(last update 2 h ago)` in `--muted`.
- Layer `unavailable`: `Live fire data unavailable` / `Live quake data unavailable` in `--muted`,
  no accent colour; the other layer stays.
- Live indicator: `● LIVE` (dot `--live`) only when both layers are `ok` and each `fetchedAt` is
  ≤ 30 min old. When exactly one layer is, `● LIVE · quakes only` / `● LIVE · fires only`. Otherwise
  `○ DELAYED` in `--muted`; `○ LOADING` before the first answer. Never show stale data as live.
- Status with one layer fresh and the other stale names both: `quakes updated 5 min ago · fires (last update 2 h ago)`.
- Data age behind the indicator: server data cache 10 min (stale-while-revalidate) + CDN `s-maxage=300`,
  so with steady traffic a visitor gets data ≤ ~20 min old, under the 30-min LIVE limit. After a long
  idle period the first answer can be older; its real `fetchedAt` then shows `○ DELAYED` and the true age.
- Static mode: `public/fallback/earth.webp` (alt `Earth from space`) with the same text, counter
  and callout text.

## 9. Assets and loading

| File | Size | Used by |
|---|---|---|
| `public/textures/earth-day-4096.webp` | 626 KB | full |
| `public/textures/earth-night-4096.webp` | 119 KB | full |
| `public/textures/earth-day-2048.webp` | 200 KB | lite |
| `public/textures/earth-night-2048.webp` | 31 KB | lite |
| `public/fallback/earth.webp` (1200 px still) | 64 KB | static |
| 3 woff2 fonts | ~96 KB | all |

- Get URLs only from `texturesFor(mode)` in `lib/textures.ts`. Full loads only the 4096 pair, lite
  only the 2048 pair. Load textures inside the globe after the mode is known. **No
  `<link rel="preload">` for textures.** `tests/textures.test.ts` fails if any other source file names
  a texture.
- Budget: `public/textures/` < 2,000,000 bytes (now ~975 KB), images ≤ 4096 px wide
  (`tests/budget.test.ts`). Initial load target < 3 MB.
- Sources, credit lines and processing: `public/textures/CREDITS.md`.

## 10. Credits (Task 9)

Credit by name only, no logos. Hero line: `Data: USGS · NASA FIRMS · Imagery: NASA`, linking to
`#credits`; it stays short, with no satellite name. The credits section (`id="credits"`) names the
satellite only from the `satellite` field of the live `/api/fires` response, e.g.
`NASA FIRMS (VIIRS NOAA-20)` (never hard-coded; plain `NASA FIRMS` before data or when fires are
unavailable). It reads the page's one live poll (shared with the hero), not a second request. Footer texture credits use the lines in `public/textures/CREDITS.md`
("NASA Earth Observatory" for Blue Marble; "NASA Earth Observatory images by Joshua Stevens, using
Suomi NPP VIIRS data from Miguel Román, NASA GSFC" for Black Marble). Font licences: OFL, files in
`app/fonts/`.

## 11. Accessibility checklist

- Text contrast AA or better (§2); no text on the lit globe without the scrim.
- Canvas has `aria-hidden="true"`; every number and the callout exist as DOM text.
- Pause control for continuous motion; reduced motion respected.
- Legend uses words and shapes, not colour alone.
- Visible focus on every control; touch targets ≥ 44×44 px; no hover-only information.
- Headline is the page `h1`.

## 12. Explore (v2 Task 3, used by Tasks 4–5)

Approved 2026-12-06: layout option A "Side column", plus Clear/Esc to drop the selection.
No new fonts or colours. The section `h2` reuses Instrument Serif (§3 reserved it for the
headline; same font, one more heading level).

### Copy

| Element | Text | Style |
|---|---|---|
| `h2` (`id="explore-title"`; section `id="explore"`, `aria-labelledby="explore-title"`) | `Explore the last 24 hours` | display 400, `clamp(2.25rem, 2.5vw + 1.25rem, 3.5rem)`, line height 1, `--foreground`; no eyebrow label |
| Intro (one line) | `Turn the globe, zoom in, and select any earthquake or fire to see what happened, where and when.` | sans 400, 1rem / 1.6, `--muted`, max 60ch, 12 px below the `h2` |
| Hint, fine pointer | `Drag to rotate · Ctrl/⌘ + scroll to zoom` | sans 400, 0.875rem / 1.5, `--muted` |
| Hint, coarse pointer | `Drag to rotate · pinch to zoom` | same |
| List heading (`h3`) | `Largest earthquakes` | sans 500, 1rem, `--foreground` |
| Panel, nothing selected | `Select a point on the globe` | sans 400, 1rem, `--muted` |
| List, quakes ok but 0 | `No earthquakes in the last 24 h` (replaces the rows) | sans 400, 1rem, `--muted` |
| Status line, fires unavailable | `Live fire data unavailable` | sans 400, 0.875rem, `--muted` |
| Status line, quakes unavailable | `Live quake data unavailable` (§8); the list shows the same text | same |
| Clear button | `Clear` (accessible name `Clear selection`) | sans 500, 0.875rem, `--muted`, hover `--foreground` |
| Panel link (quakes only) | `View on USGS` + visually hidden ` (opens in a new tab)` | `.text-link` |

### Layout

Section padding: inline `clamp(24px, 5vw, 80px)` (as `.hero-pad`); block 6rem (≥ 1024 px),
4rem (< 1024 px). Heading block (h2 + intro) max 40rem, then 2.5rem gap to the content.

**Desktop ≥ 1024 px** — grid `minmax(0, 1fr) 24rem`, column gap `clamp(24px, 3vw, 48px)`,
`align-items: start`.
- Left: globe box, square, side `min(80svh, 760px, 100%)`, sticky together with its hint as one
  block (`position: sticky; top: 2rem`, so the box never slides over the hint), centred in its column. Zoom pill inside the box, bottom-right, inset 16 px. Hint 12 px under the
  box, left-aligned.
- Right column, **fixed heights**, so the row is always 912 px tall:

| Block | Height |
|---|---|
| Toggle row (two pills side by side, gap 8 px) | 44 px |
| gap | 12 px |
| Status line (empty but reserved when both layers are ok) | 20 px |
| gap | 20 px |
| Detail panel (fixed; content never exceeds it, title max 3 lines) | 20rem (320 px) |
| gap | 24 px |
| List heading | 32 px |
| 10 list rows × 44 px | 440 px |

- List row (desktop, one line, `button`): `M 6.1` (mono 500 0.875rem, `--quake`, width 3.5rem) ·
  place (sans 0.875rem, `--foreground`, one line with ellipsis) · `3 h ago` (mono 0.8125rem,
  `--muted`, right-aligned). Row top border 1 px `rgb(243 239 231 / 0.08)`, padding-inline 12 px,
  hover background `rgb(243 239 231 / 0.04)`. The button's accessible name has the full place,
  e.g. "Magnitude 6.1, 112 km SW of Abepura, Indonesia, 3 h ago". Fewer than 10 quakes: the rows
  that exist; the block keeps its 440 px.

```
┌──────────────────────────────────────────────────────────────────┐
│ Explore the last 24 hours                                        │
│ Turn the globe, zoom in, and select any earthquake or fire …     │
│                                                                  │
│      ╭─────────────────╮          [◯ Earthquakes 37] [● Fires 1,204]
│   ╭──  ░▓▓▓▓▓▓░       ──╮         (status line)                  │
│  │  ░▓▓▓▓◎▓▓▓▓  ✶ ░░     │      │ ◯ EARTHQUAKE          Clear    │
│  │  ░▓▓▓▓▓▓  ✶✶ ░        │      │ M 5.4 · 10 km S of Tokyo, Japan│
│   ╰── ░░▓▓▓▓✶░░       ──╯   [+] │ Depth             35 km        │
│      ╰─────────────────╯    [−] │ Time              1 h ago      │
│  Drag to rotate · Ctrl/⌘ + scroll to zoom │ Location 35.70° N, … │
│  (globe box sticky)             │ View on USGS ↗                 │
│                                   Largest earthquakes            │
│                                   M 6.1  112 km SW of Ab…  3 h ago│
│                                   … 10 rows                      │
└──────────────────────────────────────────────────────────────────┘
```

**Tablet 768–1023 px** — as mobile; globe box side `min(100vw, 640px)`, centred; panel, status
line and list max 40rem.

**Mobile < 768 px** — one column, in this order:
heading block → toggle row (wraps if needed, gap 8 px) → 16 px → globe box, full bleed, side
`100vw` (zoom pill inside, bottom-right, inset 12 px) → 16 px → hint → 16 px → status line
(20 px, reserved) → detail panel, height **20rem** fixed → 32 px → list heading (40 px) → 10 rows
× 64 px, two lines: `M 6.1 · 10 km · 3 h ago` (mono 0.8125rem, magnitude in `--quake`, rest
`--muted`), then place (sans 0.875rem, `--foreground`, one line with ellipsis).

```
┌───────────────────────┐
│ Explore the last      │
│ 24 hours              │
│ Turn the globe, …     │
│ [◯ Earthquakes 37]    │
│ [● Fires 1,204]       │
│╭─────────────────────╮│
││   ░▓▓▓◎▓▓▓  ✶       ││  globe box = 100vw square
││   ░▓▓▓▓ ✶✶░    [+]  ││
││                [−]  ││
│╰─────────────────────╯│
│ Drag to rotate ·      │
│ pinch to zoom         │
│ Select a point on the │
│ globe                 │
│ Largest earthquakes   │
│ M 6.1 · 10 km · 3 h   │
│ 112 km SW of Abep…    │
└───────────────────────┘
```

### Layer toggles

- `button` with `aria-pressed`; pill height 44 px, padding-inline 14 px, inner gap 10 px,
  `rounded-full`, background `--scrim`.
- Content: swatch 12 px · label `Earthquakes` / `Fires` (sans 500 0.875rem) · count (mono 500
  0.8125rem, `tabular-nums`, `37`, `1,204`). Accessible name = the visible text ("Earthquakes 37").
- Swatch keeps the shape rule (§2): quake = 1.5 px ring, fire = filled dot.
- **On:** border 1 px `var(--quake)` / `var(--fire)` — the DOM tokens equal `QUAKE_COLOR` `#FF6A5A`
  and `FIRE_COLOR` `#FFB547` in `components/globe/PointLayer.tsx` (use the tokens, not raw hex);
  swatch in that colour; text `--foreground`.
- **Off:** border 1 px `rgb(243 239 231 / 0.16)`; swatch `--muted` at 50% opacity; text `--muted`.
- Hover: background `rgb(243 239 231 / 0.08)` (as the hero pause button).
- **Unavailable:** `disabled`, count `—`, border 1 px dashed `rgb(243 239 231 / 0.16)`; the status
  line names the layer (copy above).
- 0 points with status ok: stays enabled, count `0`.

### Zoom buttons

- One vertical pill: background `--scrim`, border 1 px `rgb(243 239 231 / 0.16)`, `rounded-full`,
  two 44 × 44 px buttons, glyphs `+` and `−` (U+2212), mono 1.25rem, `--foreground`.
- `aria-label` `Zoom in` → `zoomBy(0.8)`, `Zoom out` → `zoomBy(1.25)`. Hover as toggles.
- Hidden in static mode (no globe).

### Detail panel

`aria-live="polite"`, `aria-atomic="true"`. Not a card: desktop has a 1 px border-left,
mobile a 1 px border-top, `rgb(243 239 231 / 0.16)`, with 24 px padding on that side.
Content, top to bottom:
1. **Kind row** (44 px tall): swatch + `EARTHQUAKE` / `ACTIVE FIRE` (mono 0.75rem, uppercase,
   tracking 0.14em, `--muted`) on the left; **Clear** button on the right — shown only while a point
   is selected; text button, min 44 × 44 px, padding-inline 12 px.
2. **Title**: `describeQuake(...).title` / `describeFire(...).title` exactly as returned; sans 500,
   1.25rem / 1.3, `--foreground`, max 3 lines (clamp), 8 px under the kind row.
3. **Rows** as `<dl>`, 12 px under the title, in the order `lib/explore.ts` returns: `dt` sans
   0.875rem `--muted`, `dd` mono 0.875rem `--foreground` `tabular-nums`; each row 1 px top border
   `rgb(243 239 231 / 0.08)`, padding 10 px 0.
4. **Link** (quakes only): `View on USGS` with `describeQuake(...).href`, `target="_blank"`,
   `rel="noopener"`.

Nothing selected: only `Select a point on the globe` (no kind row, no Clear).
Content swap: opacity fade 200 ms `--ease-out`; instant with reduced motion.

### Clearing the selection

- Ways: the **Clear** button; **Esc** while a point is selected (wherever focus is); a click on
  empty space on the globe; switching off the selected point's layer.
- Result: `onSelect(null)`; the panel shows `Select a point on the globe`; the highlight ring and the
  list row's selected state go away.
- Focus after Clear or Esc: moves to the first enabled toggle in the toggle row (the Clear button
  no longer exists, so focus must not be left on it). Click on empty globe and layer-off do not move
  focus.
- Esc with nothing selected does nothing (no `preventDefault`).

### Selected point

- Globe: one extra ring (quake-ring geometry) at the item's lat/lon, colour `#F3EFE7`
  (`--foreground`) at 0.9, size `max(2 × item size, 0.02)` radii (`quakeSize` / `fireSize`), no pulse.
  Same for quakes and fires. It differs from the hero's largest-quake marker (1.6×, 50%). Explore has
  no largest-quake callout.
- List: the selected row has `aria-current="true"`, background `rgb(243 239 231 / 0.06)` and a 2 px
  inset bar in `--foreground` on the left.

### Globe box

- Square, `aspect-ratio: 1`, background `--background`; canvas `aria-hidden="true"`, not focusable;
  stars as in the hero.
- Camera starts at 4.0 radii (globe ≈ 82% of the box) with the hero's default view (§5); zoom
  1.6–4.0 radii (`clampDistance`); no pan; no auto-rotation in Explore.
- Wheel as in §5: plain wheel scrolls the page; Ctrl/⌘ + wheel zooms. Touch: `touch-action: pan-y`.
- Static mode: the box shows `public/fallback/earth.webp` with `alt=""`; toggles with counts,
  status line, panel and list stay and work.

### LazyMount height (CLS)

`<LazyMount minHeight="var(--explore-min-h)">`, and the mounted `<section id="explore">` gets
`min-height: var(--explore-min-h)` too, defined in `app/globals.css`:

| Width | `--explore-min-h` |
|---|---|
| < 768 px | `calc(100vw + 90rem)` |
| 768–1023 px | `calc(min(100vw, 640px) + 90rem)` |
| ≥ 1024 px | `80rem` |

**Not measured yet.** These are calculated from the fixed heights above plus an estimated heading
block (~8rem desktop, ~10rem mobile). Dev must measure the mounted section in a browser at **375,
768 and 1280 px** wide and set the variable so it equals the real height, changing the variable, not
the content. Check for no layout shift (CLS 0 from this section), including the case where the
`↓ Data & credits` link jumps to `#credits` and mounts Explore while Credits is on screen.

### Keyboard and focus

- Tab order: toggles → zoom buttons → Clear (when shown) → panel link → list rows. The canvas is
  not in the tab order; the list is the keyboard path to every quake.
- Focus ring on every control: `outline: 2px solid var(--foreground); outline-offset: 2px`
  (as the §7 pause button and `.text-link`); `:focus-visible` only.
- Activating a list row selects the quake and calls `flyTo`; focus stays on the row. Below
  1024 px the panel is then scrolled into view with `scrollIntoView({ block: "nearest" })`
  (`behavior: "smooth"`, or `"auto"` with reduced motion).
- Touch targets ≥ 44 × 44 px everywhere (desktop list rows are 44 px tall).

### Motion

| | Full | Lite | Reduced motion |
|---|---|---|---|
| `flyTo` | camera 800 ms, `--ease-in-out` | same | jumps, no animation |
| Zoom buttons | distance over 400 ms, `--ease-out` | same | jumps |
| Orbit | damping 0.08 | same | damping off |
| Quake pulse, fire flicker | as the hero (§7) | none | none |
| Panel content | fade 200 ms | same | instant |

## 13. Story (v2 Task 14, used by Tasks 15–21)

Approved 2026-12-07: layout option A "Margin notes" (text left, sticky globe right, as the hero and
Explore). No new fonts. New colours only for the temperature ramp below (data colours, never chrome).
Section `id="story"`, `h2` `How we got here` (`id="story-title"`, same style as the Explore `h2`),
intro under it: `Four records, measured for decades, show how the planet has changed.` (sans 400,
1rem / 1.6, `--muted`, max 60ch). Order on the page: Hero, Story, Explore, Credits.

### Chapters

Text is real DOM, always present (also before data loads). `{…}` placeholders are filled from the
data files only (never hard-coded numbers). Kicker: mono 500, 0.75rem, uppercase, tracking 0.14em,
`--muted`. Title (`h3`): display 400, `clamp(1.75rem, 1.5vw + 1.25rem, 2.5rem)`, line height 1.05,
`--foreground`. Paragraphs: sans 400, 1rem / 1.6, `--foreground`, max 34rem; numbers inside them in
mono 500 (`tabular-nums`). Note lines: sans 400, 0.875rem / 1.5, `--muted`.

| # | Kicker | Title | Paragraphs | Note |
|---|---|---|---|---|
| 1 `temperature` | `1 · Temperature` | `A warmer surface, decade by decade` | `Each cell is one decade's average surface temperature, compared with 1951–1980. The world averaged {firstMean} in the {firstDecade}; in the {lastDecade} it averaged {lastMean}.` | `Empty cells had too few measurements. They are left blank, not counted as normal.` |
| 2 `ice` | `2 · Sea ice` | `The September ice has pulled back` | `Arctic sea ice is smallest every September. In {iceFirstYear} it covered {iceExtentFirst} million km²; in {iceLastYear}, {iceExtentLast} million km².` | `Outlines show the outer edge only; open water and islands inside it are not drawn.` |
| 3 `co2` | `3 · Carbon dioxide` | `The air itself has changed` | `Carbon dioxide has been measured on Mauna Loa, Hawai‘i, since {co2FirstYear}: {ppmFirst} then, {ppmNow} in {ppmNowMonth}.` | `{siteNote}` (the source's own note on the Maunakea months, shortened to one sentence) |
| 4 `forest` | `4 · Forests` | `Tree cover loss in Indonesia` | `From {lossFirstYear} to {lossLastYear}, Indonesia lost {lossTotal} of tree cover. The largest yearly loss was in {lossPeakYear}: {lossPeak}.` | `{caveat}` (`TREE_COVER_LOSS_CAVEAT`) and `Canopy density ≥ {threshold} %. {datasetVersion}.` |

Number formats: temperature `+0.9 °C` (sign always, one decimal); extents two decimals as in the
CSV (`7.05`); ppm one decimal (`427.6 ppm`), `{ppmNowMonth}` = `October 2026`; loss `1.2 Mha`
(`formatMha`). A chapter whose data failed shows its title, kicker and
`This chapter's data could not be loaded.` (sans 400, 0.875rem, `--muted`) instead of paragraphs.

### Camera poses

Distance in Earth radii (1.6–4), but ≥ 3.4 here: with fov 35° the globe overflows its square box below ~3.33. Longitudes move over the shortest arc.

| Pose | lat | lon | distance | Why |
|---|---|---|---|---|
| Intro (section top) | 20 | 0 | 4.0 | as the hero's framing |
| 1 temperature | 30 | 15 | 3.6 | Europe, Africa and the Arctic in one view |
| 2 ice | 78 | −40 | 3.4 | above Greenland, the whole September pack visible |
| 3 co2 | 19.5 | −155.6 | 3.8 | Mauna Loa, where CO₂ is measured (no spatial claim) |
| 4 forest | −2 | 118 | 3.4 | Indonesia |

### Light

The story is history, not "right now": its globe is lit from just above and east of the camera
(sun at pose lat + 15°, lon + 25°), so each chapter's region is in daylight. The hero and Explore
keep the real sun.

### Temperature layer

Diverging blue → neutral → orange–red (colour-blind safe, no purple). Linear between stops, clamped
at the ends. Cell opacity `min(0.8, 0.2 + 0.2 × |anomaly|)`; **no data = fully transparent** (the
Earth shows through, never grey or neutral).

| °C | −2 | −1 | 0 | +1 | +2 | +3 |
|---|---|---|---|---|---|---|
| hex | `#2C6BAC` | `#7AAFD8` | `#E9E4DA` | `#F4B36B` | `#E2703A` | `#B5332A` |

Legend (in the text column, under the paragraphs): a 12 px bar with the six stops, ticks
`−2 −1 0 +1 +2 +3 °C` (mono 400, 0.75rem, `--muted`), then a 12 × 12 px swatch with a 1 px
`--muted` outline and no fill labelled `No data`. Decade label: centred under the globe, mono 500,
1rem, `--foreground` (`1880s` … `2020s (to 2026)`), with `aria-live="off"` (the paragraph carries
the numbers).

### Sea-ice layer

- Fill: `#F3EFE7` (`--foreground`) α 0.55, drawn just above the surface (radius 1.002).
- Reference: the 1979 edge as a 1.5 px line, `#F3EFE7` α 0.9, always shown in this chapter.
- Year label under the globe (same style as the decade label): `{year}` then, in sans 400 0.875rem
  `--muted`, `September extent: {extent} million km²`.

### CO₂ chart (in the text column)

SVG, width 100 % of the column, height 220 px (180 px < 768 px), `role="img"` with an `aria-label`
giving the first and latest values. No chart library. x axis: years, ticks every 10 years
(`1960 … 2020`), mono 400 0.75rem `--muted`; y axis: ppm, 4 ticks, same style; axis lines 1 px
`--muted` α 0.4; no gridlines. Monthly `ppm`: 1 px `--muted`; `trend`: 2 px `--foreground`. Maunakea
months: a band `--muted` α 0.15 over Dec 2022–Jul 2023 with the label `Maunakea` (0.75rem, `--muted`).
Latest point: 4 px dot `--foreground` with `{ppmNow}` beside it.

### Tree cover loss chart and marker

Bar chart in the text column, one bar per year, height 200 px, bars `--foreground` α 0.85, gap 2 px;
the peak year's bar at α 1 with its value above it (mono 400, 0.75rem). Same axis style as the CO₂
chart (year ticks every 5 years). A visually hidden table (`Year`, `Tree cover loss (ha)`) follows it.
Globe marker: a ring at the centroid, radius 6° of arc, 2 px `--foreground`, no fill and **no
boundary**; label `Indonesia` beside it (mono 500, 0.8125rem, `--foreground`, on `--scrim` pill).
Not amber: tree cover loss is not fire.

### Sticky stage layout

**Desktop ≥ 1024 px:** grid `minmax(0, 34rem) minmax(0, 1fr)`, column gap `clamp(24px, 4vw, 64px)`,
section padding as Explore. Right column: the stage, `position: sticky; top: 0; height: 100svh`,
globe box square `min(80svh, 100%)`, centred; the decade/year label 16 px under the box. Left
column: the four chapter `<article>`s, each `min-height: 160svh`; the text block is sticky at
`top: 30svh` inside its article, so it stays readable while the camera rests, then scrolls away.

**Mobile and tablet < 1024 px:** the stage is sticky at the top, `height: 45svh` (globe box
`min(45svh, 100vw)`), on `--background`; articles scroll under it on `--background` with
`min-height: 140svh`; text never overlaps the globe.

Section height is reserved from the server render: `4 × chapter min-height + heading block`
(`--story-min-h` in `app/globals.css`, measured like `--explore-min-h`, §12).

### Motion

Progress `p` = chapter index + position inside it (0..4). Inside each chapter the camera rests; in
its last **25 %** it moves to the next pose with smoothstep (`--ease-in-out` feel). Temperature
decades and ice years advance with the chapter's own progress (0..1).

| | Full / lite | Reduced motion | No WebGL / static |
|---|---|---|---|
| Camera | scrubbed by scroll | jump cut to the active chapter's pose (no easing) | no globe |
| Temperature decades | scrubbed, two decades blended | last decade only, static | text + legend |
| Ice | outline morphs between years | latest year + 1979 line, static | text |
| CO₂ line | draws up to the scroll position | fully drawn | chart, fully drawn |
| Forest bars | appear up to the scroll position | all shown | chart, all shown |

The canvas is `aria-hidden="true"`; every number in the visuals is also in the chapter text.
