# Living Earth

**Live: https://living-earth-beige.vercel.app/**

Earthquakes (USGS) and active fires (NASA FIRMS) from the last 24 hours on a 3D Earth lit by the
real sun. Data sources and credits are at the bottom of the page.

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
