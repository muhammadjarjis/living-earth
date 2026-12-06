# Living Earth v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **OpenBot team mapping:** Lead assigns one task at a time. **Dev** implements (TDD, commit per task). **Reviewer** gates every task before the next starts (`/review`, tests, build). **Designer** owns Task 6. Jack approves DESIGN.md (Task 6) and the deploy (Task 10). Never push or deploy without Jack's "ok".

**Goal:** Ship v1 of Living Earth: a custom 3D globe hero with live earthquakes (USGS) and live fires (NASA FIRMS), a live counter, data credits, and fallbacks, deployed on Vercel.

**Architecture:** Next.js App Router. Two Route Handlers fetch upstream data server-side with a 10-minute revalidate cache and return a shared `LiveResponse<T>` shape; the FIRMS key never leaves the server. The client renders an R3F globe (custom day/night + atmosphere shaders, instanced point layers) chosen by a pure `chooseRenderMode()` that picks full / lite / static.

**Tech Stack:** Node 24, Next.js (App Router) + TypeScript, Tailwind CSS, React Three Fiber + drei + three, Vitest, Vercel Hobby.

**Spec:** `docs/superpowers/specs/2026-12-05-living-earth-design.md` (read it before Task 1).

## Global Constraints

- Node 24 (`.nvmrc` = `24`). English-only copy. One page.
- `FIRMS_MAP_KEY` is server-only: never `NEXT_PUBLIC_`, never in a response body, never logged.
- Live data cache: `revalidate = 600` seconds on both routes.
- Initial load budget < 3 MB; textures WebP, max 4096 px wide; total `public/textures/` < 2 MB.
- No agency logos. Credits by name only, exact names: "USGS", "NASA FIRMS", "NASA" (Blue Marble/Black Marble).
- Disclaimer copy, verbatim: `Not for emergency use. Data may be delayed.`
- Use the term "tree cover loss", never "deforestation" (v2, but applies to all copy).
- Non-commercial: no ads, analytics with ad tracking, donations or paid features.
- Allowed licences only: MIT/Apache/BSD libs, OFL fonts, CC0 or NASA-public textures.
- Do not use BMKG data.

## Review Focus

1. **Upstream down or slow (USGS/FIRMS 5xx, timeout):** page still renders the globe; hero shows "Live data unavailable" for that layer; the other layer still works. → tests in Task 3, 4, 5.
2. **FIRMS returns non-CSV text** (invalid key message, HTML error page, empty body): parser returns `[]`, route answers 502, no crash. → Task 4.
3. **`FIRMS_MAP_KEY` missing in the deploy:** `/api/fires` answers 503 `{ error: "fires_unconfigured" }`, quakes unaffected, key never echoed. → Task 4.
4. **Points at the edges** (lat ±90, lon ±180, lon 179.9 vs −179.9): placed on the sphere correctly, no NaN. → Task 2.
5. **Very large fire counts** (thousands to tens of thousands of rows/day for VIIRS world; e.g. ~6,800): capped to `MAX_FIRES = 4000` by highest FRP before sending to the client. → Task 4.

---

## File Structure

```
.nvmrc  .gitignore  .env.example  README.md
app/
  layout.tsx                 fonts, metadata
  page.tsx                   Hero + Credits
  api/quakes/route.ts        USGS → LiveResponse<Quake>
  api/fires/route.ts         FIRMS → LiveResponse<Fire>
lib/
  types.ts                   Quake, Fire, LiveResponse<T>, RenderMode
  geo.ts                     latLonToVector3
  render-mode.ts             chooseRenderMode
  live-state.ts              nextLiveState (keep last good data)
  format.ts                  formatCounter, timeAgo
  credits.ts                 CREDITS
  data/usgs.ts               parseUsgsQuakes
  data/firms.ts              parseFirmsCsv, capFires
components/
  globe/GlobeCanvas.tsx      R3F Canvas, camera, controls
  globe/Earth.tsx            sphere + day/night shader
  globe/Atmosphere.tsx       glow shader
  globe/PointLayer.tsx       instanced points (quakes + fires)
  hero/Hero.tsx              title, counter, status, picks render mode
  hero/useLive.ts            polling hook using nextLiveState
  hero/StaticEarth.tsx       image fallback
  credits/Credits.tsx        sources + disclaimer
public/textures/             earth-day.webp, earth-night.webp, CREDITS.md
public/fallback/earth.webp
tests/                       *.test.ts(x) mirroring lib/ and app/api/
DESIGN.md                    from Designer (Task 6)
```

---

### Task 1: Scaffold the repo

**Files:**
- Create: Next.js app (`create-next-app` with TypeScript, Tailwind, App Router, ESLint, no `src/`), `.nvmrc`, `.env.example`, `vitest.config.mts`, `tests/smoke.test.ts`
- Modify: `.gitignore` (add `.env*` except `.env.example`, `.gemini/`, `.vercel`)

**Interfaces:**
- Produces: `npm test` (Vitest, jsdom), `npm run build`, `npm run lint`.

- [ ] **Step 1:** In `~/OpenBot/Shared/living-earth`, `git init -b main`; scaffold Next.js into the existing folder, keeping `docs/`.
- [ ] **Step 2:** Add deps: `three @react-three/fiber @react-three/drei`; dev: `vitest @vitejs/plugin-react jsdom @testing-library/react @types/three`.
- [ ] **Step 3:** `.env.example` contains exactly `FIRMS_MAP_KEY=`; `.nvmrc` contains `24`.
- [ ] **Step 4:** Write `tests/smoke.test.ts`: `expect(1 + 1).toBe(2)`.
- [ ] **Step 5:** Run `npm test && npm run build && npm run lint`. Expected: all pass.
- [ ] **Step 6:** Commit `chore: scaffold Next.js + R3F + Vitest` (include `docs/`).

### Task 2: Shared types, geo and render mode

**Files:**
- Create: `lib/types.ts`, `lib/geo.ts`, `lib/render-mode.ts`
- Test: `tests/geo.test.ts`, `tests/render-mode.test.ts`

**Interfaces:**
- Produces:
  - `type Quake = { id: string; lat: number; lon: number; mag: number; depthKm: number; place: string; time: number }` (time = epoch ms)
  - `type Fire = { lat: number; lon: number; frp: number; confidence: "low" | "nominal" | "high"; acquiredAt: number }`
  - `type LiveResponse<T> = { items: T[]; fetchedAt: string; source: string }` (ISO time)
  - `type RenderMode = "full" | "lite" | "static"`
  - `latLonToVector3(lat: number, lon: number, radius: number): [number, number, number]` — degrees in, y-up: `x = r·cos(lat)·cos(lon)`, `y = r·sin(lat)`, `z = −r·cos(lat)·sin(lon)`. Task 7 rotates the Earth mesh so lon 0 sits on Greenwich.
  - `chooseRenderMode(c: { webgl: boolean; reducedMotion: boolean; deviceMemoryGb?: number; cores?: number }): RenderMode`

- [ ] **Step 1: Failing tests** (`tests/geo.test.ts`):
  - `latLonToVector3(90, 0, 1)` ≈ `[0, 1, 0]`; `(-90, 123, 1)` ≈ `[0, -1, 0]`.
  - `(0, 0, 2)` ≈ `[2, 0, 0]`; `(0, 90, 1)` ≈ `[0, 0, -1]`.
  - `(0, 180, 1)` and `(0, -180, 1)` both ≈ `[-1, 0, 0]`.
  - every output has length ≈ radius and no `NaN` for lat ∈ {−90, 0, 90} × lon ∈ {−180, −179.9, 0, 179.9, 180}.
- [ ] **Step 2: Failing tests** (`tests/render-mode.test.ts`):
  - `{webgl:false, reducedMotion:false}` → `"static"`.
  - `{webgl:true, reducedMotion:true}` → `"lite"`.
  - `{webgl:true, reducedMotion:false, deviceMemoryGb:2}` → `"lite"`; `cores:2` → `"lite"`.
  - `{webgl:true, reducedMotion:false, deviceMemoryGb:8, cores:8}` → `"full"`; missing memory/cores → `"full"`.
- [ ] **Step 3:** Run `npm test`. Expected: FAIL (modules missing).
- [ ] **Step 4:** Implement `lib/types.ts`, `lib/geo.ts`, `lib/render-mode.ts` (lite when memory ≤ 4 GB or cores ≤ 4).
- [ ] **Step 5:** Run `npm test`. Expected: PASS.
- [ ] **Step 6:** Commit `feat: shared types, latLonToVector3, chooseRenderMode`.

### Task 3: Live earthquakes route (USGS)

**Files:**
- Create: `lib/data/usgs.ts`, `app/api/quakes/route.ts`
- Test: `tests/usgs.test.ts`, `tests/api-quakes.test.ts`, fixture `tests/fixtures/usgs-2.5-day.json` (3 features: one normal, one with `mag: null`, one at lon 179.9)

**Interfaces:**
- Consumes: `Quake`, `LiveResponse<T>` (Task 2).
- Produces: `parseUsgsQuakes(json: unknown): Quake[]`; `GET /api/quakes` → `200 LiveResponse<Quake>` with `source: "USGS"`, or `502 { error: "quakes_unavailable" }`.
- Upstream: `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson`; `coordinates = [lon, lat, depthKm]`; `id` = `feature.id`.

- [ ] **Step 1: Failing tests:**
  - fixture → 2 quakes (the `mag: null` one dropped), fields mapped exactly, lon 179.9 kept.
  - `parseUsgsQuakes(null)`, `({})`, `({features:"x"})` → `[]`.
  - route with `fetch` mocked to the fixture → 200, `items.length === 2`, `source === "USGS"`, `fetchedAt` is ISO.
  - route with `fetch` mocked to reject, and to return status 500 → 502 `{ error: "quakes_unavailable" }`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement parser; route uses `fetch(url, { next: { revalidate: 600 } })`, `export const revalidate = 600`, 8 s timeout via `AbortSignal.timeout(8000)`.
  - Note: `cacheComponents` was removed from `next.config.ts`; it does not allow route segment config such as `export const revalidate`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: /api/quakes from USGS with 10-min cache`.

### Task 4: Live fires route (NASA FIRMS)

**Files:**
- Create: `lib/data/firms.ts`, `app/api/fires/route.ts`
- Test: `tests/firms.test.ts`, `tests/api-fires.test.ts`, fixture `tests/fixtures/firms-viirs.csv` (header + 5 rows, confidences `l`, `n`, `h`)

**Interfaces:**
- Consumes: `Fire`, `LiveResponse<T>` (Task 2).
- Produces: `parseFirmsCsv(csv: string): Fire[]`; `isFirmsCsv(csv: string): boolean` (header present, even with no rows); `capFires(fires: Fire[], max: number): Fire[]` (highest `frp` first); `MAX_FIRES = 4000`; `FIRMS_SOURCES`; `type FiresResponse = LiveResponse<Fire> & { satellite: string }` (`lib/types.ts`); `GET /api/fires` → `200 FiresResponse` with `source: "NASA FIRMS"` and `satellite` = the source used, `503 { error: "fires_unconfigured" }`, or `502 { error: "fires_unavailable" }`.
- Upstream: `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${FIRMS_MAP_KEY}/${source}/world/1`, sources tried in order `VIIRS_NOAA20_NRT` → `VIIRS_NOAA21_NRT` → `VIIRS_SNPP_NRT`; the first with ≥ 1 valid fire wins (a source can return only the header). Each fetch: `cache: "no-store"`, timeout min(8 s, rest of a 15 s total budget), skipped under 1 s left; `export const maxDuration = 20`. Columns used: `latitude, longitude, frp, confidence, acq_date, acq_time` (`acq_time` is `HHMM` UTC). Confidence map: `l→low, n→nominal, h→high`.

- [ ] **Step 1: Failing tests:**
  - fixture → 5 fires, confidence mapped, `acquiredAt` = UTC epoch of `acq_date` + `acq_time`.
  - `parseFirmsCsv("")`, `("Invalid MAP_KEY.")`, `("<html>…</html>")` → `[]`.
  - `capFires` of 10 fires with max 3 → the 3 highest `frp`, sorted desc.
  - route, env unset → 503 `fires_unconfigured`, and `fetch` not called.
  - route, env `FIRMS_MAP_KEY="SECRET123"`, fetch → fixture: 200, `source === "NASA FIRMS"`, and `JSON.stringify(body)` does not contain `SECRET123`.
  - route, fetch returns `"Invalid MAP_KEY."` with 200, or rejects → 502 `fires_unavailable`, body without the key.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement; `export const revalidate = 600`, but cache the parsed, capped result with `unstable_cache(fetchFires, ["firms-viirs-world-1d", "v2"], { revalidate: 600 })`, not `next.revalidate` (the raw CSV is > 2 MB, and Next logs the full URL, with the key, for oversized fetch-cache entries); total failure throws, so it is not cached; errors logged without the URL.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: /api/fires from NASA FIRMS, key server-only, capped`.

### Task 5: Client live state, counter and time-ago

**Files:**
- Create: `lib/live-state.ts`, `lib/format.ts`, `components/hero/useLive.ts`
- Test: `tests/live-state.test.ts`, `tests/format.test.ts`

**Interfaces:**
- Consumes: `LiveResponse<T>` (Task 2), routes (Tasks 3–4).
- Produces:
  - `type LiveState<T> = { data: LiveResponse<T> | null; status: "loading" | "ok" | "stale" | "unavailable" }`
  - `nextLiveState<T>(prev: LiveState<T>, outcome: { ok: true; body: LiveResponse<T> } | { ok: false }): LiveState<T>`
  - `formatCounter(fires: number, quakes: number): string` → e.g. `"1,204 fires · 37 quakes in the last 24h"` (en-US grouping; singular `"1 fire"`, `"1 quake"`)
  - `timeAgo(iso: string, now: number): string` → `"just now"` (< 1 min), `"5 min ago"`, `"2 h ago"`
  - `useLive<T>(url: string, intervalMs = 600_000): LiveState<T>`

- [ ] **Step 1: Failing tests:**
  - loading + ok → `ok` with body; ok + failure → `stale` keeping previous data; loading + failure → `unavailable`, data `null`.
  - `formatCounter(1204, 37)`, `(1, 1)`, `(0, 0)` → exact strings above (`"0 fires · 0 quakes in the last 24h"`).
  - `timeAgo` boundaries: 59 s → `"just now"`, 60 s → `"1 min ago"`, 119 min → `"1 h ago"`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement; `useLive` fetches on mount and every `intervalMs`, folds results through `nextLiveState`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: live state that keeps last good data, counter and time-ago`.

### Task 6: Design direction and textures (Designer)

**Files:**
- Create: `DESIGN.md`, `public/textures/earth-day.webp`, `public/textures/earth-night.webp`, `public/textures/CREDITS.md`, `public/fallback/earth.webp`
- Test: `tests/budget.test.ts`

**Interfaces:**
- Produces: DESIGN.md tokens (colours, fonts, motion) used by Tasks 7–9; texture paths above.

- [ ] **Step 1:** Use ui-ux-pro-max + `/impeccable init` to propose **2–3 directions** for a cinematic, dark "Earth from space" hero (not purple gradients, not default Inter). Jack picks one; write `DESIGN.md`.
- [ ] **Step 2:** Get NASA Blue Marble (day) and Black Marble (night) equirectangular images; resize to 4096×2048, export WebP; record each image's own credit line + source URL in `public/textures/CREDITS.md`. Make `public/fallback/earth.webp` (≤ 300 KB still of the globe).
- [ ] **Step 3: Test** `tests/budget.test.ts`: sum of file sizes in `public/textures/` < 2,000,000 bytes; each image width ≤ 4096 (read with `sharp` as a dev dep or WebP header parse).
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `design: direction, NASA textures with credits, size budget test`.

### Task 7: Globe rendering

**Files:**
- Create: `components/globe/GlobeCanvas.tsx`, `Earth.tsx`, `Atmosphere.tsx`, `PointLayer.tsx`
- Test: `tests/point-layer.test.tsx`

**Interfaces:**
- Consumes: `latLonToVector3`, `RenderMode`, `Quake`, `Fire`, textures (Task 6), DESIGN.md tokens.
- Produces:
  - `<GlobeCanvas mode: Exclude<RenderMode,"static"> quakes: Quake[] fires: Fire[] />`
  - `<PointLayer points: { lat: number; lon: number; size: number; color: string }[] radius: number pulse?: boolean />` — one `InstancedMesh`, `count === points.length`.
  - `toQuakePoints(q: Quake[]): ...` (size from `mag`), `toFirePoints(f: Fire[]): ...` (size from `frp`) exported from `PointLayer.tsx`.

- [ ] **Step 1: Failing test:** `toQuakePoints` maps magnitude monotonically (mag 6 > mag 3 size); `toFirePoints` likewise for `frp`; both keep `lat/lon` unchanged.
- [ ] **Step 2:** Run test. Expected: FAIL.
- [ ] **Step 3:** Implement: day/night blend by sun direction in a custom `ShaderMaterial`; additive back-side atmosphere; slow auto-rotation in `full` mode only; `lite` = DPR capped at 1.5, no pulse animation, fires capped to 1,000 client-side; `OrbitControls` with zoom limits.
- [ ] **Step 4:** Run tests. Expected: PASS. Then `npm run dev` and check: a quake at Tokyo (35.7, 139.7) renders over Japan; Greenwich (51.5, 0) over London; Chrome DevTools FPS meter ≈ 60 fps on a laptop in `full` mode.
- [ ] **Step 5:** Commit `feat: custom globe with day/night shader, atmosphere, instanced points`.

### Task 8: Hero and fallbacks

**Files:**
- Create: `components/hero/Hero.tsx`, `components/hero/StaticEarth.tsx`
- Modify: `app/page.tsx`, `app/layout.tsx`
- Test: `tests/hero.test.tsx`

**Interfaces:**
- Consumes: `useLive`, `formatCounter`, `timeAgo` (Task 5), `chooseRenderMode` (Task 2), `GlobeCanvas` (Task 7).

- [ ] **Step 1: Failing tests** (GlobeCanvas mocked, `useLive` mocked):
  - both layers `ok` → shows `formatCounter` text and `"updated 5 min ago"`.
  - fires `unavailable`, quakes `ok` → shows `"Live fire data unavailable"`, still shows quake count.
  - `stale` → shows the old count plus `"(last update 2 h ago)"`.
  - render mode `static` → renders `StaticEarth` (img alt `"Earth from space"`), not `GlobeCanvas`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement; headline `Earth, right now.`; detect WebGL via a test canvas, `prefers-reduced-motion`, `navigator.deviceMemory`, `hardwareConcurrency`; load `GlobeCanvas` with `next/dynamic` (`ssr: false`).
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: hero with live counter, status and fallbacks`.

### Task 9: Credits and disclaimer

**Files:**
- Create: `lib/credits.ts`, `components/credits/Credits.tsx`
- Modify: `app/page.tsx`
- Test: `tests/credits.test.tsx`

**Interfaces:**
- Produces: `type Credit = { name: string; what: string; url: string; licence: string }`; `CREDITS: Credit[]` with exactly the v1 sources: USGS (earthquakes), NASA FIRMS (active fires), NASA (Blue Marble / Black Marble textures).

- [ ] **Step 1: Failing tests:** rendered footer contains `"USGS"`, `"NASA FIRMS"`, `"NASA"`, the exact disclaimer `Not for emergency use. Data may be delayed.`, a link to the GitHub repo, and a link to Jack's portfolio; every `CREDITS` entry has a non-empty `url` and `licence`.
- [ ] **Step 2:** Run tests. Expected: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat: data credits and disclaimer`.

### Task 10: QA and deploy (Reviewer + Jack)

- [ ] **Step 1:** Reviewer: `/review` on the whole branch, `/qa` on `npm run build && npm start`, `/impeccable audit`. Fix all P0/P1.
- [ ] **Step 2:** Lighthouse (mobile) on the production build: Performance ≥ 80, Accessibility ≥ 95; network panel shows first load < 3 MB.
- [ ] **Step 3:** Check no secret in the client: `grep -r "FIRMS_MAP_KEY" .next/static` → no matches.
- [ ] **Step 4:** Jack creates GitHub repo `living-earth`, gets a FIRMS MAP_KEY (firms.modaps.eosdis.nasa.gov/api/map_key), and says "ok" to push.
- [ ] **Step 5:** Push; import in Vercel; set `FIRMS_MAP_KEY` env var; deploy. Verify `/api/quakes` and `/api/fires` return 200 on the live URL and the hero counter shows numbers.
- [ ] **Step 6:** README: what it is, live URL, stack, data sources + credits, how to run locally.
