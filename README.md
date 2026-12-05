# Living Earth

Earthquakes (USGS) and active fires (NASA FIRMS) from the last 24 hours on a 3D Earth lit by the
real sun. Work in progress: not deployed yet, and the credits section is still to come.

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
