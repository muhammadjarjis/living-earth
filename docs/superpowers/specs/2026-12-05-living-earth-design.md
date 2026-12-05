# Living Earth — Design

Date: 2026-12-05 · Owner: Muhammad Jarjis ("Jack"), Frontend Engineer
Builder: OpenBot agent team (Lead, Designer, Dev, Reviewer) on Claude Code
Project folder: `~/OpenBot/Shared/living-earth` (new GitHub repo, separate from the portfolio repo)

## 1. Intent and why

A public showcase website for Jack's portfolio. The audience is **recruiters and hiring
engineers** (general, not one specific company). In the first ~10 seconds they should see
"this person can build impressive 3D + animation", and on a closer look "and real
engineering: live data, performance, clean architecture".

Concept: an interactive 3D Earth showing **what is happening on the planet right now**
(live), followed by a short **scroll-driven story of how the climate has changed**
(historical), ending in a free **explore** mode. It fits Jack's background (climate-tech,
maps, data-viz, 3D) without copying his work product (Carbon ATLAS).

## 2. Goals, non-goals, anti-goals

Goals
- Strong first impression: a custom-rendered globe with live data in the hero.
- Scroll storytelling with camera moves and animated data (GSAP ScrollTrigger).
- Real data from public sources, fetched server-side and cached.
- Fast and smooth: good Lighthouse scores, works on mid-range phones.
- Publicly deployable with every data source used within its terms.

Non-goals
- No user accounts, saving, sharing, comments, or notifications.
- No alerting or emergency use.
- No Indonesian-government data (BMKG) — see Constraints.
- No CMS; content lives in code/JSON.
- No multi-language for v1 (English only).

Anti-goals (fails even if it "works")
- Looks like a stock library demo (generic `react-globe.gl` look, default Inter + purple gradients).
- Heavy and slow: multi-MB textures, jank on scroll, battery drain.
- Breaks a data source's terms, exposes an API key, or shows data without attribution.
- Misleads: wrong units, "tree cover loss" called "deforestation", stale data shown as live.

## 3. Constraints

Licensing and data (verified 2026-12-05; re-check official pages before launch)

| Use | Source | Access | Terms |
|---|---|---|---|
| Live earthquakes | USGS GeoJSON feeds (`earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php`) | No key | US gov data; credit "USGS" |
| Live fires | NASA FIRMS API | Free **MAP_KEY** (server-side only); 5,000 transactions / 10 min | Credit "NASA FIRMS" |
| Weather (optional layer) | Open-Meteo | No key; free tier **non-commercial**, < 10k calls/day | CC BY 4.0; credit Open-Meteo + underlying source |
| Globe texture | NASA Blue Marble / Visible Earth (+ Black Marble night lights) | Static files | Free; mandatory credit "NASA" (use each image's credit line) |
| Global temperature 1880→now | NASA GISTEMP v4 | Static CSV | Credit "NASA GISS/GISTEMP" + suggested citation |
| Arctic sea ice | NSIDC Sea Ice Index v4 (G02135) | Static CSV | Free; **citation required** (DOI of version used) |
| CO₂ (Mauna Loa) | NOAA GML | Static text | US gov, no copyright; acknowledge "NOAA Global Monitoring Laboratory"; note late-2022 gap |
| Tree cover loss | Hansen/UMD via Global Forest Watch | Static (pre-aggregated) | CC BY 4.0; cite Hansen et al. 2013; call it "tree cover loss" |

- **Excluded:** BMKG — integrating its data into third-party apps needs written permission.
- **Non-commercial:** no ads, donations, sponsorship, paid features or client work. If that
  changes, Open-Meteo and Vercel need paid plans.
- No agency logos (NASA/USGS/NOAA insignia). Credit by name only.
- All other assets must be freely licensed: MIT/Apache libs, OFL fonts, CC0 models/textures.

Technical
- Hosting: Vercel Hobby (free). Start on `*.vercel.app`; later a subdomain of a personal
  domain (e.g. `earth.<domain>`).
- Secrets (FIRMS MAP_KEY) only in Vercel env vars, never in client bundles.
- Bandwidth budget: textures compressed (WebP/KTX2, ~4K max); initial load target < 3 MB.
- Node 24 (`.nvmrc`).

## 4. Approaches considered

1. **Custom globe with React Three Fiber + GLSL shaders — CHOSEN.** Own Earth rendering:
   day/night textures, atmosphere glow, instanced data points, camera choreography.
   Trade-off: most work and needs a low-power fallback, but it is the only option that
   shows 3D + animation skill instead of library usage.
2. `react-globe.gl` — fastest to build; rejected because it looks like every other demo.
3. MapLibre + deck.gl globe projection — most geographically precise; rejected because it
   reads as a map app, not a cinematic 3D piece, and overlaps Carbon ATLAS.

## 5. Decided parts of the how

Stack: Next.js (App Router) + TypeScript + React Three Fiber + drei + GSAP ScrollTrigger +
Tailwind. Deploy on Vercel.

Page flow (one page, English):
1. **Hero — "Earth, right now."** Rotating globe with live earthquakes (pulsing markers sized
   by magnitude) and active fires (glowing points). A small live counter
   ("1,204 fires · 37 quakes in the last 24h") and "updated X min ago".
2. **Story — "How we got here."** 3–4 scroll chapters, camera moves per chapter.
   Hybrid data approach (decided): real spatial data where it is cheap, honest summaries
   where it is not. Never draw geography the data does not contain.
   - Temperature: globe tints by **gridded** anomaly — GISTEMP gridded data downsampled to a
     coarse grid (~2°) and **per decade** (1880s → 2020s), encoded as small data textures.
     A year/decade counter runs alongside.
   - Ice: camera to the Arctic; **real** sea-ice extent outlines (NSIDC G02135 polygons,
     September minimum, simplified) morph across selected years.
   - CO₂: rising curve (NOAA Mauna Loa) as a chart beside the globe; no spatial claim.
   - Forests: camera to one region with notable tree cover loss; the region is highlighted
     and the **numbers** (Hansen/GFW, pre-aggregated) are shown as text/chart. No fake
     pixel-level loss map.
3. **Explore.** Free orbit/zoom; toggle layers (quakes, fires, optional weather); click a
   point for details.
4. **Footer — Data & credits.** Every source, citation and licence; disclaimer
   "Not for emergency use. Data may be delayed."; link to the GitHub repo and Jack's portfolio.

Data architecture
- Live data via Next.js Route Handlers that fetch upstream and cache ~10 minutes
  (revalidate), so visitors never hit upstream APIs directly.
- Historical data: a **script in the repo** downloads and pre-processes the sources into
  small JSON / data-texture files that are **committed** (not fetched during the Vercel
  build). Each output records source, version/DOI and fetch date for the credits section.
  Re-run monthly (manually or via a scheduled GitHub Action) to keep "now" current.
- If a live source fails, show the last cached data with its timestamp, never a broken globe.

Quality bar
- 60 fps on a recent laptop; usable on a mid-range phone (reduce point count, DPR cap).
- `prefers-reduced-motion`: no auto-rotation/scroll camera; static, readable chapters.
- Fallback when WebGL is unavailable: static image + the same text/charts.
- Accessible text alternatives for every chapter (numbers in text, not only visuals).

## 6. Phasing

- **v1 (ship first, portfolio-ready on its own):** Hero (globe + live quakes + live fires +
  counter + "updated X min ago"), Data & credits footer, disclaimer, low-power fallback,
  no-WebGL fallback, reduced-motion support, deploy on Vercel.
- **v2:** Story chapters (temperature, ice, CO₂, forests), the historical data script, and
  Explore mode (layer toggles, click for details). Optional weather layer.
- v1 must not block v2: structure the globe so data layers and camera choreography can be
  added without rewriting the hero.

No hard deadline.

## 7. Left to the builder

- Exact visual design (palette, typography, motion style) — Designer proposes, Jack approves.
- Shader implementation details, texture resolutions and compression tooling.
- Exact chapter copy and which region/time windows to feature.
- Whether the weather layer ships in v1 or later.
- Test strategy (unit tests for data parsing/caching; visual/QA via Reviewer).
- Repo name (suggested: `living-earth`).
