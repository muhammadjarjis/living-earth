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
