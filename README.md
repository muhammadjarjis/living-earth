# Living Earth

**Live: https://living-earth-beige.vercel.app/**

Earthquakes (USGS) and active fires (NASA FIRMS) from the last 24 hours on a 3D Earth lit by the
real sun. Data sources and credits are at the bottom of the page.

The page has four parts:

1. **Hero** — the live Earth (v1).
2. **How we got here** (v2) — a scroll story in four chapters on a sticky globe: surface temperature
   anomalies per decade (NASA GISTEMP), the September Arctic sea-ice edge (NSIDC), CO₂ at Mauna Loa
   (NOAA GML) and tree cover loss in Indonesia (Global Forest Watch). Every number in the visuals is
   also in the chapter text. With reduced motion the camera cuts between chapters and every visual is
   shown in its final state; without WebGL the chapters show text and charts only.
3. **Explore** (v2) — the last 24 hours on a globe you can turn and zoom, with layer toggles and a
   list of the largest earthquakes.
4. **Data & credits** — every source with its licence, citation, DOI and fetch date.

Story and Explore are loaded only when the reader scrolls near them, so the first load is the same
as v1.

## Run locally

```bash
npm install
npm run dev   # http://localhost:3000
```

Fire data needs a free NASA FIRMS map key in `FIRMS_MAP_KEY` (for example in `.env.local`, which is
not committed). Without it, the page shows "Live fire data unavailable".

## Checks

```bash
npm test
npm run lint
npm run build
```

Design: `DESIGN.md`. Plan: `docs/superpowers/plans/`. Imagery credits: `public/textures/CREDITS.md`.

## Refreshing historical data

The story's historical data (CO₂, tree cover loss, temperature, sea ice) is made by scripts in
`scripts/history/` and committed as small files in `public/data/` (about 60 KB gzip in all). It is
**committed, not fetched at build**: nothing is downloaded during the Vercel build or by the server,
and the browser loads each file from `/data/` when its chapter comes near. Refresh it by hand
monthly or yearly, then commit the result:

```bash
npm run data:all   # or one dataset: data:co2, data:forest, data:temperature, data:ice
npm test           # size budget (< 500,000 B gzip in public/data/) and wording checks
```

Raw downloads go to `scripts/raw/` (not committed). Each script records its source, version, DOI,
licence, citation and fetch date in `public/data/sources.json`.

## Licences

- **GSAP** (scroll story, ScrollTrigger): "Standard 'No Charge' GSAP License", read on
  2026-12-06 at https://gsap.com/standard-license (effective 30 April 2025, last modified 30 May
  2025). GSAP and all its plugins, including ScrollTrigger, are free for any website, commercial or
  not. It forbids using GSAP in no-code visual animation tools that compete with Webflow's animation
  builder, reverse engineering it to build such a competing product, and removing or altering GSAP's
  proprietary notices. No attribution is required. This non-commercial portfolio site is a permitted
  use.

## v2 baseline

Measured by Jack on commit `cd797b0` (`LazyMount` not yet used on the page, so the page equals v1).
The v2 gates (Tasks 7 and 22) use the same method and compare against these numbers.

| Metric | Baseline | v2 limit |
|---|---|---|
| First Load JS of `/` (gzip) | 187,512 B (8 scripts in the initial HTML, `gzip -9`; 604,561 B raw) | ≤ 190,584 B (baseline + 3 KB) |
| Lighthouse mobile Performance | 90 | ≥ 80 |
| Accessibility / Best Practices / SEO | 100 / 100 / 100 | 100 / 100 / 100 |
| CLS | 0.001 | < 0.1 |
| LCP / TBT / FCP | 2.8 s / 280 ms / 0.8 s | no limit, report changes |

Method: First Load JS = sum of the gzip size of every `<script src="/_next/...">` in the HTML of `/`
served by `next start` (Next 16 no longer prints First Load JS in the build output). Lighthouse =
lighthouse@12, mobile, median of 5 runs against a local `next start`.
