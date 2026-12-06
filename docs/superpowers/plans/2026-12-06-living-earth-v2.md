# Living Earth v2 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **OpenBot team mapping:** Lead assigns one task per message. **Dev** implements (TDD, own commit per task; before saying done: `npm test && npm run lint && npm run build` pass). **Designer** only does Tasks 3 and 14. **Reviewer** gates only at the end of v2a (Task 7) and v2b (Task 22). Jack approves the design tasks and every push. Never push or deploy without Jack's "ok"; Jack pushes via `/gstack-ship`. Never read `.env.local`.

**Goal:** Add to the live v1 site (a) an Explore section with free orbit/zoom, quake/fire layer toggles and click-for-details (v2a), and (b) a 4-chapter scroll story "How we got here" (temperature, sea ice, CO₂, tree cover loss) driven by small committed historical data files (v2b).

**Architecture:** Explore and Story are new sections below the hero, each mounted lazily when near the viewport (hero bundle unchanged). Each has its own R3F canvas that reuses `Earth`, `Atmosphere`, `PointLayer` and the Stars. Historical data is produced by manual scripts in `scripts/` into `public/data/` (committed, fetched by the browser only when a chapter is near, never at Vercel build). Story camera is driven imperatively from a pose ref (no React re-render per scroll tick); GSAP ScrollTrigger only reports progress, layout uses CSS `position: sticky`.

**Tech Stack:** v1 stack + GSAP ScrollTrigger (story chunk only). Script dev-deps: `netcdfjs`, `fflate`, `shapefile`, `proj4`. Node 24 runs scripts as native TypeScript (`node scripts/x.ts`).

**Spec:** `docs/superpowers/specs/2026-12-05-living-earth-design.md` (sections 5 Story/Explore/Data architecture, 6 Phasing). v1 plan: `docs/superpowers/plans/2026-12-05-living-earth-v1.md`; design tokens: `DESIGN.md`. Read all three first.

**Decisions made with Jack (2026-12-06):** GSAP ScrollTrigger (lazy); forest region = Indonesia; sea ice = 5 Septembers: 1979, 1990, 2000, 2012, latest (2026 is available); Explore zoom = Ctrl/⌘+wheel + on-screen +/− buttons, details in a side panel (below the globe on mobile).

## Global Constraints

- Node 24, English-only copy, one page. Order on the page: Hero, Story (v2b), Explore, Credits.
- **Do not break the v1 hero.** Lighthouse mobile on the production build: Performance ≥ 80, Accessibility = 100, Best Practices = 100, SEO = 100, CLS < 0.1. First Load JS of `/` ≤ 190,584 B gzip (README "v2 baseline": 187,512 B + 3 KB; method: sum of gzip sizes of all `<script src="/_next/...">` in the HTML of `/` on `next start`; Lighthouse = median of 5 runs, lighthouse@12 mobile). Story and Explore code and data load only when near the viewport.
- Historical data: produced only by `scripts/`, committed in `public/data/`, **never fetched during the Vercel build or by the server at request time**. Total gzip size of `public/data/*` < 500,000 bytes (tested, Task 8).
- Every dataset has a `public/data/sources.json` entry: `{ name, dataset, url, version, doi, licence, citation, fetchedAt }` (`fetchedAt` = `YYYY-MM-DD`; `doi` null when the source has none). **The task that adds a dataset also adds its credit and citation in `lib/credits.ts` + the credits test.** Citation text is copied from the source's own page, never written from memory.
- Copy rules: "tree cover loss", never "deforestation" (tested, Task 8). Numbers in chapter copy come from the data files, never hard-coded. Not for emergency use. Data may be delayed. (existing disclaimer stays).
- `prefers-reduced-motion`: no auto-rotation, no scroll-scrubbed camera, no counters running; chapters become static, readable text and charts.
- No BMKG data, no agency logos (credit by name only), non-commercial (no ads/donations/paid features). No weather layer (Open-Meteo is out of v2).
- Libraries: MIT/Apache/BSD only, **except GSAP** (its own free "standard license", approved by Jack). Task 8 Step 1 reads the current GSAP licence page and records the result in the README before any v2b work; Task 15 only installs the package.
- No secrets in the client; `FIRMS_MAP_KEY` stays server-only. Do not read `.env.local`. Do not push.

## Review Focus

1. **No-data vs zero (temperature):** a cell without GISTEMP data in a decade (e.g. polar/ocean cells in the 1880s) is untinted, never painted as a 0 °C anomaly; the partial last decade is labelled "2020s (to YYYY)". → Task 11, 17.
2. **Longitude wrap:** the camera moves between chapters over the shortest way across ±180°; the sea-ice outline closes with no seam at lon −180/180. → Task 12, 15, 18.
3. **A history file fails (404, bad JSON, slow network):** that chapter keeps its text and shows "This chapter's data could not be loaded."; other chapters, Explore and Credits keep working; no crash, no blank globe. → Task 13, 16.
4. **Explore picking:** clicking the far side of the globe, empty space, or two overlapping points picks only a visible point (or nothing); an empty layer (0 quakes or fires) or an unavailable live feed shows an empty state, not a broken toggle; the panel closes when its layer is switched off. → Task 1, 5.
5. **Reduced motion and no WebGL:** with `prefers-reduced-motion` or no WebGL 2, all four chapters are readable with their numbers as text (no scrub, no canvas), and the hero still works as in v1. → Task 16, 21.

---

## File Structure

```
scripts/
  lib/sources.ts              recordSource(): merge a SourceMeta into public/data/sources.json
  lib/fetch-file.ts           download to scripts/raw/ (gitignored), return path
  history/noaa-co2.ts   gfw-forest.ts   gistemp.ts   nsidc-ice.ts     one entry per dataset
  history/parse-*.ts          pure parsers/transforms used by the entries (unit-tested)
public/data/                  co2.json  forest-indonesia.json  temperature.json  temperature.bin  ice.json  sources.json
lib/
  explore.ts                  pickNearest, describeQuake, describeFire, toggleLayer
  credits.ts                  (modify) add historical credits
  history/types.ts            SourceMeta, Co2Data, ForestData, TemperatureMeta, IceData
  history/load.ts             loadHistory(key) lazy + cached fetch with validation
  story/chapters.ts           CHAPTERS, Chapter, CameraPose
  story/camera.ts             lerpPose, poseAt, poseToPosition
  story/copy.ts               chapter text built from data
components/
  lazy/useNearViewport.ts  lazy/LazyMount.tsx
  globe/Stars.tsx             (moved out of GlobeCanvas.tsx, unchanged)
  explore/Explore.tsx  ExploreGlobe.tsx  DetailPanel.tsx  LayerToggles.tsx  ZoomButtons.tsx  QuakeList.tsx
  story/StorySection.tsx  StoryStage.tsx  useStoryProgress.ts  Co2Chart.tsx  ForestChart.tsx
  story/layers/TemperatureLayer.tsx  IceLayer.tsx  ForestMarker.tsx
tests/                        mirror of the above (+ tests/fixtures/history/)
```

---

# v2a — Explore

### Task 1: Explore logic (pure)

**Files:**
- Create: `lib/explore.ts`
- Test: `tests/explore.test.ts`

**Interfaces:**
- Consumes: `Quake`, `Fire` (`lib/types.ts`), `timeAgo` (`lib/format.ts`).
- Produces:
  - `type ExploreLayers = { quakes: boolean; fires: boolean }`; `toggleLayer(l: ExploreLayers, k: keyof ExploreLayers): ExploreLayers`
  - `type Pickable = { kind: "quake" | "fire"; index: number; x: number; y: number; visible: boolean }` (x/y = CSS px from `markerScreen`)
  - `pickNearest(click: { x: number; y: number }, items: Pickable[], maxPx: number): Pickable | null` — nearest `visible` item within `maxPx`; ties go to `quake`.
  - `describeQuake(q: Quake, now: number): { title: string; rows: [label: string, value: string][]; href: string }`; `describeFire(f: Fire, now: number): { title: string; rows: [string, string][] }`
  - Note: `timeAgo(iso: string, now: number)` takes an ISO string, but `Quake.time` and `Fire.acquiredAt` are epoch-ms numbers. Both describe functions call `timeAgo(new Date(x).toISOString(), now)`.

- [ ] **Step 1: Failing tests** (`tests/explore.test.ts`):
  - `toggleLayer` flips only the named key and does not mutate its input.
  - `pickNearest({x:10,y:10}, [...])`: returns the closer of two items; returns `null` when the nearest is farther than `maxPx`; ignores `visible: false` items even when they are nearest; `[]` → `null`; equal distance quake vs fire → the quake.
  - `describeQuake({ id:"us7000x", mag:5.4, place:"10 km S of Tokyo, Japan", depthKm:35, time: now - 3_600_000, lat:35.7, lon:139.7 }, now)` → `title === "M 5.4 · 10 km S of Tokyo, Japan"`, rows contain `["Depth","35 km"]`, `["Time","1 h ago"]`, `["Location","35.70° N, 139.70° E"]`, `href === "https://earthquake.usgs.gov/earthquakes/eventpage/us7000x"`.
  - `describeFire({ lat:-3.2, lon:-60.1, frp:42.5, confidence:"high", acquiredAt: now - 600_000 }, now)` → rows contain `["Fire power","42.5 MW"]`, `["Confidence","High"]`, `["Detected","10 min ago"]`, `["Location","3.20° S, 60.10° W"]`.
  - the `"1 h ago"` / `"10 min ago"` rows above prove the number → ISO conversion (inputs are epoch ms).
  - hemispheres: lat 0 → `"0.00° N"`, lon 0 → `"0.00° E"`; lon −180 → `"180.00° W"`.
- [ ] **Step 2:** Run `npx vitest run tests/explore.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. FRP shown with one decimal; coordinates two decimals.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(explore): layer toggle, point picking and detail text`.

### Task 2: Lazy mount for below-the-fold sections

**Files:**
- Create: `components/lazy/useNearViewport.ts`, `components/lazy/LazyMount.tsx`
- Test: `tests/lazy-mount.test.tsx`
- Modify: `README.md` (record baseline numbers, see Step 5)

**Interfaces:**
- Produces:
  - `useNearViewport(ref: RefObject<Element | null>, opts?: { margin?: string; keep?: boolean }): boolean` — `IntersectionObserver` with `rootMargin` default `"600px 0px"`; with `keep: true` (default) it stays `true` once seen; without `IntersectionObserver` (old browser, jsdom) returns `true`.
  - `<LazyMount minHeight: string, children: ReactNode, id?: string />` — a block of `minHeight` (so nothing shifts) that renders `children` only once near the viewport.
- Consumed by: Tasks 5, 6, 16.

- [ ] **Step 1: Failing tests** (IntersectionObserver mocked): children are not rendered before the observer fires; rendered after `isIntersecting: true`; stay rendered after it leaves; the placeholder keeps `style.minHeight`; no `IntersectionObserver` global → children render at once.
- [ ] **Step 2:** Run `npx vitest run tests/lazy-mount.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement; the observer disconnects on unmount and when it fires with `keep`.
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Done by Jack, not Dev (the sandbox cannot run `npm run build`): the baseline was measured on commit `cd797b0` and is in `README.md` under "v2 baseline".

### Task 3: Explore design (Designer, then Jack approves)

**Files:**
- Modify: `DESIGN.md` (new `## 12. Explore`)

**Interfaces:**
- Produces, as exact values for Tasks 4–5: section heading and one-line intro copy; layout at ≥ 1024 px (globe + side panel) and < 768 px (globe, then panel below); toggle design (names "Earthquakes", "Fires", on/off colours = `QUAKE_COLOR`, `FIRE_COLOR`, count inside each toggle); zoom button design; detail panel content hierarchy; empty states copy ("No earthquakes in the last 24 h", "Live fire data unavailable", "Select a point on the globe"); selected-point highlight (ring colour and size); the globe box size and its `minHeight` for `LazyMount`; keyboard focus style; reduced-motion behaviour (no fly-to animation).

- [ ] **Step 1:** Designer proposes the Explore layout as a short note with 2 options max, referencing existing tokens in `DESIGN.md` §2–§4 (no new fonts or colours unless justified). Jack picks. **Picked 2026-12-06: Option A (side column) with Esc and a "Clear" button to deselect.**
- [ ] **Step 2:** Write the chosen design into `DESIGN.md` §12 with the exact values above.
- [ ] **Step 3:** Commit `design: Explore section`.

### Task 4: ExploreGlobe (canvas)

**Files:**
- Create: `components/globe/Stars.tsx` (cut from `GlobeCanvas.tsx`, unchanged), `components/explore/ExploreGlobe.tsx`
- Modify: `components/globe/GlobeCanvas.tsx` (import `Stars`)
- Test: `tests/explore-globe.test.tsx`, existing `tests/hero.test.tsx` and `tests/point-layer.test.tsx` stay green

**Interfaces:**
- Consumes: `Earth`, `Atmosphere`, `PointLayer`, `toQuakePoints`, `toFirePoints`, `capFires`, `globeBudget`, `markerScreen`, `requireModifierForWheelZoom`, `glFactory`, `sunDirection`, `pickNearest`, `ExploreLayers`, `Pickable`.
- Produces:
  - `type ExploreGlobeHandle = { zoomBy(factor: number): void; flyTo(lat: number, lon: number): void }` (distance clamped to 1.6–4 radii; `flyTo` jumps when reduced motion)
  - `<ExploreGlobe mode: Exclude<RenderMode,"static"> quakes: Quake[] fires: Fire[] layers: ExploreLayers selected: { kind: "quake" | "fire"; index: number } | null onSelect(sel | null): void onError?(): void ref: Ref<ExploreGlobeHandle> />`
  - `clampDistance(d: number): number` exported for tests (min 1.6, max 4)

- [ ] **Step 1: Failing tests:** `clampDistance(0.5) === 1.6`, `(9) === 4`, `(2.5) === 2.5`; with `layers = { quakes: false, fires: true }` the quake `PointLayer` is not rendered (assert via the `points` prop of a mocked `PointLayer`); `selected` adds one highlight point at that item's lat/lon (colour/size from DESIGN.md §12).
- [ ] **Step 2:** Run `npx vitest run tests/explore-globe.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement. Orbit via `OrbitControls` with damping, `enablePan={false}`, no auto-rotation, `requireModifierForWheelZoom`, `touch-action: pan-y` like the hero. Click vs drag: only a pointer-up within 6 px and 300 ms of pointer-down counts as a click; then project all visible points with `markerScreen`, call `pickNearest(click, items, 18)`, and `onSelect` with the result (or `null`). Frameloop `"demand"` unless the camera is moving. Textures via `globeBudget` as in the hero.
- [ ] **Step 4:** Run tests, then `npm test`. Expected: all PASS (the hero still renders the same stars).
- [ ] **Step 5:** Commit `feat(explore): free-orbit globe with layer visibility and click picking`.

### Task 5: Explore section UI and page wiring

**Files:**
- Create: `components/explore/Explore.tsx`, `DetailPanel.tsx`, `LayerToggles.tsx`, `ZoomButtons.tsx`, `QuakeList.tsx`
- Modify: `app/page.tsx` — inside the existing `<LiveDataProvider>`: Hero, then `<LazyMount minHeight=… ><Explore /></LazyMount>`, then Credits (`Explore` calls `useLiveData`, which throws outside the provider)
- Test: `tests/explore.test.tsx`

**Interfaces:**
- Consumes: `useLiveData`, `useRenderMode`, `ExploreGlobe`/`ExploreGlobeHandle`, `describeQuake`, `describeFire`, `toggleLayer`, `largestQuake`, `formatLayerCounter`, DESIGN.md §12.
- Produces: `<Explore />` (client; `next/dynamic` import of `ExploreGlobe` with `ssr: false`; `id="explore"`, labelled heading).

- [ ] **Step 1: Failing tests** (`ExploreGlobe` mocked, `useLiveData` mocked):
  - toggles are `button`s with `aria-pressed`, labels "Earthquakes" and "Fires" with counts; pressing one flips the `layers` prop passed to the globe.
  - nothing selected → panel shows "Select a point on the globe"; `onSelect({kind:"quake",index:0})` shows the quake's `describeQuake` title and a link "View on USGS" with the `href`; fire selection shows fire rows.
  - switching off the layer of the selected point clears the selection.
  - a "Clear" button (visible only while a point is selected) and the Escape key (focus inside Explore) call `onSelect(null)`-equivalent state: the panel returns to "Select a point on the globe" and focus moves to the globe's toggle row.
  - 0 quakes → "No earthquakes in the last 24 h"; fires `unavailable` → "Live fire data unavailable" and the fires toggle disabled.
  - `QuakeList` renders the 10 largest quakes as buttons (keyboard path); activating one selects it and calls `flyTo` on the handle.
  - zoom buttons labelled "Zoom in" / "Zoom out" call `zoomBy(0.8)` / `zoomBy(1.25)`.
  - render mode `static` → no globe; the `QuakeList` and counts still render.
- [ ] **Step 2:** Run `npx vitest run tests/explore.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement per DESIGN.md §12. The panel is `aria-live="polite"`. Hint text near the globe: "Ctrl/⌘ + scroll to zoom".
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. Expected: PASS; `/` First Load JS ≤ 190,584 B gzip (README "v2 baseline", same method).
- [ ] **Step 5:** Commit `feat(explore): Explore section with layer toggles, details and keyboard list`.

### Task 6: Pause the hero globe when it is off screen

**Files:**
- Modify: `components/hero/Hero.tsx`
- Test: `tests/hero.test.tsx` (add cases)

**Interfaces:**
- Consumes: `useNearViewport(ref, { margin: "0px", keep: false })` (Task 2).

- [ ] **Step 1: Failing tests:** when the hero is not intersecting, `GlobeCanvas` receives `paused={true}` even if the user did not press "Pause rotation"; when it intersects again it is `false`; the user's pause button state is unchanged by scrolling (still `aria-pressed` as the user left it).
- [ ] **Step 2:** Run `npx vitest run tests/hero.test.tsx`. Expected: FAIL on the new cases.
- [ ] **Step 3:** Implement: `paused = userPaused || !heroInView`. No other hero change.
- [ ] **Step 4:** Run `npm test`. Expected: PASS.
- [ ] **Step 5:** Commit `perf(hero): pause the globe while it is off screen`.

### Task 7: v2a gate (Reviewer, then Jack)

- [ ] **Step 1:** Reviewer: `/review` on the v2a commits, `npm run build && npm start`, `/qa` on Explore (mouse, touch emulation, keyboard-only: toggles, zoom buttons, quake list, panel).
- [ ] **Step 2:** Lighthouse mobile on the production build (`npx lighthouse http://localhost:3000 --form-factor=mobile --only-categories=performance,accessibility,best-practices,seo`): meets the Global Constraints; report CLS and compare First Load JS with the baseline.
- [ ] **Step 3:** Check that scrolling with the mouse wheel over Explore scrolls the page (no scroll trap) and Ctrl/⌘+wheel zooms.
- [ ] **Step 4:** Fix all P0/P1. Jack says "ok" before `/gstack-ship`.

---

# v2b — Historical data and Story

### Task 8: History script foundation and budgets

**Files:**
- Create: `scripts/lib/sources.ts`, `scripts/lib/fetch-file.ts`, `lib/history/types.ts` (only `SourceMeta`, `SourceKey` now), `public/data/sources.json` (`{}`), `tests/history-budget.test.ts`, `tests/copy-terms.test.ts`, `tests/sources.test.ts`
- Modify: `package.json` (scripts `data:co2`, `data:forest`, `data:temperature`, `data:ice`, `data:all`, each `node scripts/history/<x>.ts`), `tsconfig.json` (`"allowImportingTsExtensions": true`), `.gitignore` (`scripts/raw/`), `README.md` ("Refreshing historical data": run monthly or yearly, then commit)

**Interfaces:**
- Produces:
  - `type SourceKey = "noaa-co2" | "gfw-tree-cover-loss" | "gistemp" | "nsidc-sea-ice"`
  - `type SourceMeta = { name: string; dataset: string; url: string; version: string; doi: string | null; licence: string; citation: string; fetchedAt: string }`
  - `recordSource(key: SourceKey, meta: SourceMeta, file?: string): void` — merges into `public/data/sources.json` (sorted keys, 2-space JSON, trailing newline); rejects `fetchedAt` not matching `/^\d{4}-\d{2}-\d{2}$/` and empty `version`/`citation`.
  - `fetchToRaw(url: string, name: string): Promise<string>` — saves to `scripts/raw/<name>`, returns the path; throws on non-200.

- [ ] **Step 1: GSAP licence check (no install).** Open the current GSAP licence page (gsap.com standard license) and write in the README ("Licences" section): licence name, date read, that it is free to use including ScrollTrigger, and what it forbids. If it forbids this non-commercial portfolio use, **stop and tell Lead**; the story then falls back to a hand-written scroll hook (Lead replans Tasks 15–16).
- [ ] **Step 2: Failing tests:**
  - `tests/history-budget.test.ts`: sum of `gzipSync(file).length` over every file in `public/data/` is `< 500_000`.
  - `tests/sources.test.ts`: `recordSource` writes into a temp file path (inject the path), merges a second key without losing the first, throws on a bad date and on an empty `version`.
  - `tests/copy-terms.test.ts`: no file under `app/`, `components/`, `lib/`, `public/data/*.json` contains `/deforestation/i`; `lib/credits.ts` and `lib/story/chapters.ts` (when it exists) contain "tree cover loss" if they mention forests.
- [ ] **Step 3:** Run `npx vitest run tests/history-budget.test.ts tests/sources.test.ts tests/copy-terms.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement. `scripts/` is not part of the Next bundle; add it to ESLint's scope but not to `app` imports.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 6:** Commit `chore(data): history script helpers, source records, size and wording guards, GSAP licence note`.

### Task 9: CO₂ — NOAA Mauna Loa (script, data, credit)

**Files:**
- Create: `scripts/history/parse-co2.ts`, `scripts/history/noaa-co2.ts`, `public/data/co2.json`, `tests/fixtures/history/co2_mm_mlo.txt` (real header + ~8 data lines incl. a `-99.99` line and a negative-stdev interpolated line), `tests/parse-co2.test.ts`
- Modify: `lib/history/types.ts` (add `Co2Data`), `public/data/sources.json`, `lib/credits.ts`, `components/credits/Credits.tsx`, `tests/credits.test.tsx`

**Interfaces:**
- Produces:
  - `type Credit` in `lib/credits.ts` gains two **optional** fields: `fetchedAt?: string` (`YYYY-MM-DD`) and `doi?: string | null`. `Credits.tsx` shows them when present: "Data fetched: YYYY-MM-DD" and "DOI: <doi>" (link `https://doi.org/<doi>`). Existing v1 credits stay unchanged. Tasks 10–12 use the same fields.
  - `type Co2Data = { t: number[]; ppm: number[]; trend: number[]; siteChange: { from: number; to: number; note: string }; latest: { t: number; ppm: number } }` (`t` = decimal year; `ppm` = monthly average, `trend` = de-seasonalised)
  - `parseCo2(text: string): Co2Data` — drops months whose average is `-99.99`; keeps NOAA-interpolated months; `siteChange` = `{ from: 2022.917, to: 2023.5, note }` where `note` is the file header's own sentence about the Mauna Loa eruption and the Maunakea observations (December 2022 to July 2023), copied from the fetched file.
  - Script source: `https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt` (checked 2026-12-06: 200, ~60 KB, header documents the Maunakea period).

- [ ] **Step 1: Failing tests:** fixture → `t`, `ppm`, `trend` have equal length; the `-99.99` month is absent; `latest` equals the last data line; `siteChange.note` contains "Maunakea"; `t` strictly increasing.
- [ ] **Step 2:** Run `npx vitest run tests/parse-co2.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement parser and entry (`fetchToRaw` → `parseCo2` → write `public/data/co2.json` compact JSON → `recordSource("noaa-co2", …)` with the file's own header citation text and `fetchedAt` = today). Run `npm run data:co2`.
- [ ] **Step 4: Credit** in `lib/credits.ts`: `name: "NOAA Global Monitoring Laboratory"`, what = "Monthly mean CO₂ at Mauna Loa, 1958 to now (December 2022 to July 2023 measured at Maunakea after the Mauna Loa eruption)", the GML data-use/citation wording from the header, `licence` = the header's statement that the data are freely available (U.S. government), URL `https://gml.noaa.gov/ccgg/trends/`; tests: the credit exists with a non-empty `licence`, `creditLines` and `fetchedAt` equal to `sources.json["noaa-co2"].fetchedAt`; the rendered `<Credits />` shows `Data fetched: <that date>`; a v1 credit without `fetchedAt` renders no "Data fetched" line.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS (budget test included). Commit `feat(data): NOAA Mauna Loa CO2 series, source record and credit`.

### Task 10: Tree cover loss — Hansen/UMD via GFW, Indonesia (script, data, credit)

**Files:**
- Create: `scripts/history/parse-gfw.ts`, `scripts/history/gfw-forest.ts`, `public/data/forest-indonesia.json`, `tests/fixtures/history/gfw-indonesia.csv` (the real header + the first ≥ 5 data rows), `tests/parse-gfw.test.ts`
- Modify: `lib/history/types.ts` (add `ForestData`), `public/data/sources.json`, `lib/credits.ts`, `tests/credits.test.tsx`

**Interfaces:**
- Produces:
  - `type ForestData = { region: "Indonesia"; canopyThresholdPct: number; years: number[]; lossHa: number[]; centroid: { lat: number; lon: number } }`
  - `parseGfwLoss(csv: string): { years: number[]; lossHa: number[] }` — written against the real file's header; years ascending and contiguous, `lossHa` ≥ 0 and finite.
  - Entry accepts `--input <path>` (a CSV already on disk) or fetches a URL constant; `centroid` is `{ lat: -2, lon: 118 }` (a camera/marker anchor, not a boundary).

- [ ] **Step 1:** Find the official per-country annual "tree cover loss" download for Indonesia (Global Forest Watch country dashboard "Download data", canopy density threshold the dashboard defaults to, e.g. 30 %). Record exact URL, dataset version (e.g. "UMD Hansen v1.x, 2001–YYYY") and threshold in the script header. **If no keyless URL exists,** the script requires `--input` and Jack downloads the CSV once into `scripts/raw/` (never put an API key in the repo or chat; if the GFW API needs a key, use the manual download instead).
- [ ] **Step 2: Failing tests:** fixture → equal-length arrays, years contiguous and ascending, all values finite and ≥ 0; a CSV with a missing/unparseable value throws `Error` naming the row; wrong header → throws.
- [ ] **Step 3:** Run `npx vitest run tests/parse-gfw.test.ts`. Expected: FAIL. Implement; run `npm run data:forest -- --input scripts/raw/<file>` (or without args if a URL was found). Check the output covers 2001 to the latest year.
- [ ] **Step 4: Credit** in `lib/credits.ts`: name "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch"; what uses the term "tree cover loss" and states the canopy threshold; citation "Hansen, M. C. et al. (2013). High-Resolution Global Maps of 21st-Century Forest Cover Change. Science 342 (15 November): 850–53. doi:10.1126/science.1244693" plus the dataset version from Step 1; licence "CC BY 4.0". Add a caveat line, exported as `TREE_COVER_LOSS_CAVEAT` from `lib/credits.ts` (Task 20 reuses it): "Tree cover loss is the removal or death of tree cover from any cause, including plantation harvest and fire; it does not always mean permanent forest removal." Set the new `Credit.fetchedAt` (and `doi`: `10.1126/science.1244693`). Test: credit exists, mentions "tree cover loss", `fetchedAt` matches `sources.json["gfw-tree-cover-loss"]`, and it renders in `<Credits />`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS. Commit `feat(data): Indonesia tree cover loss (Hansen/GFW), source record and credit`.

### Task 11: Temperature — GISTEMP gridded, per decade (script, data, credit)

**Files:**
- Create: `scripts/history/parse-gistemp.ts`, `scripts/history/gistemp.ts`, `public/data/temperature.json`, `public/data/temperature.bin`, `tests/parse-gistemp.test.ts`
- Modify: `lib/history/types.ts` (add `TemperatureMeta`), `package.json` (dev dep `netcdfjs`), `public/data/sources.json`, `lib/credits.ts`, `tests/credits.test.tsx`

**Interfaces:**
- Produces:
  - `type TemperatureMeta = { decades: string[]; startYears: number[]; width: 180; height: 90; cellDeg: 2; baseline: "1951–1980"; scale: 0.1; nodata: -128; lastYear: number; lastMonth: number; globalMeanC: (number | null)[]; file: "temperature.bin" }` (`decades[i]` = `"1880s"` … `"2020s"`; the last label is `"2020s (to YYYY)"`)
  - `.bin` layout: `decades.length × 90 × 180` bytes of `Int8`, decade-major, then rows north→south (row 0 = lat 89 centre), then columns west→east (column 0 = lon −179 centre); value = anomaly in 0.1 °C steps clamped to ±12.7; `-128` = no data.
  - `cellIndex(lat: number, lon: number): number` = `floor((90 − lat) / 2) * 180 + floor((lon + 180) / 2)`, rows clamped 0..89, columns clamped 0..179.
  - `decadeMeans(monthly: Float32Array, times: { year: number }[], width: number, height: number, minCoverage = 0.5): { decades: number[]; cells: Int8Array[] }` — per cell, mean of the non-missing months in the decade; a cell with fewer than `minCoverage` of its months present is `-128`.
  - `globalMean(cells: Int8Array, height: number, width: number): number | null` — cos(latitude)-weighted mean over non-nodata cells, in °C.
  - Source: `https://data.giss.nasa.gov/pub/gistemp/gistemp1200_GHCNv4_ERSSTv5.nc.gz` (checked 2026-12-06: 200, ~26 MB; native 2° grid, anomalies vs 1951–1980; variable names and the missing-value flag to be confirmed in the file).

- [ ] **Step 1: Failing tests** (tiny synthetic 4×2 grid, 24 months): `cellIndex(89, -179) === 0`, `cellIndex(-89, 179) === 90*180-1`, `cellIndex(0, 0) === 45*180 + 90`, `cellIndex(90, 180) === 179`, `cellIndex(-90, -180) === 89*180`; a cell present in all months → mean ×10 rounded; a cell present in 40 % of months → `-128`; a value of exactly 0.0 °C stays `0` (not nodata); clamped at ±127; `globalMean` of a uniform 1.0 °C field = 1.0; a field of 1.0 north of the equator and nodata south → 1.0 (weights ignore nodata); all nodata → `null`.
- [ ] **Step 2:** Run `npx vitest run tests/parse-gistemp.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; entry downloads and gunzips to `scripts/raw/`, reads with `netcdfjs`, writes `.bin` and `temperature.json`, records the source (version string from the file's own attributes, `doi: null` unless the GISTEMP page gives one). Run `npm run data:temperature`. Check: `.bin` size = `decades.length*16200` bytes and gzip size is reported by the script; the 2020s label carries the real last year.
- [ ] **Step 4: Credit:** name "NASA GISS/GISTEMP"; what = "Gridded global surface temperature anomalies (2° grid, decade means 1880s–2020s, vs 1951–1980)"; the suggested citation text copied from `https://data.giss.nasa.gov/gistemp/` (GISTEMP Team + Lenssen et al. 2019 as the page states them); licence wording from the page. Set `Credit.fetchedAt` (and `doi` if the page gives one). Test: credit exists, `fetchedAt` matches `sources.json["gistemp"]`, and it renders in `<Credits />`.
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS. Commit `feat(data): GISTEMP gridded decade means, source record and credit`.

### Task 12: Sea ice — NSIDC G02135 September edge (script, data, credit)

**Files:**
- Create: `scripts/history/ice-geometry.ts` (pure), `scripts/history/nsidc-ice.ts`, `public/data/ice.json`, `tests/ice-geometry.test.ts`, `tests/fixtures/history/n_09_extent.csv` (header + 5 rows), `tests/fixtures/history/nsidc-listing.html`
- Modify: `lib/history/types.ts` (add `IceData`), `package.json` (dev deps `fflate`, `shapefile`, `proj4`), `public/data/sources.json`, `lib/credits.ts`, `tests/credits.test.tsx`

**Interfaces:**
- Produces:
  - `type IceData = { years: number[]; extentMkm2: number[]; stepDeg: 1; startLonDeg: -180; edgeLatDeg: number[][] }` — `edgeLatDeg[y][i]` = latitude (0.1° precision) of the outermost ice edge on the meridian `lon = -180 + i`, `i = 0..359`; `90` when no ice reaches that meridian. Ring closes by wrapping `i = 359 → 0` (no stored duplicate).
  - `edgeProfile(rings: [x: number, y: number][][], project: (lon: number, lat: number) => [number, number], unproject: (x: number, y: number) => [number, number]): number[]` — for each meridian, intersect the ray from the pole (plane origin) with every ring edge in the projected plane and take the farthest crossing, converted to latitude with `unproject`.
  - `latestSeptemberYear(listingHtml: string): number` — highest `YYYY` in `extent_N_YYYY09_polygon_v4.0.zip` names.
  - Years: `[1979, 1990, 2000, 2012, latestSeptemberYear(...)]`. Polygon files: `https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly/shapefiles/shp_extent/09_Sep/extent_N_<YYYY>09_polygon_v4.0.zip` (listing checked 2026-12-06: 1979–2026 present). Extent numbers (million km²): `…/north/monthly/data/N_09_extent_v4.0.csv` (checked: 1979 = 7.05, 2026 = 4.81).
  - Projection: use the `.prj` shipped in each zip with `proj4` (NSIDC polar stereographic north); do not hard-code parameters from memory.

- [ ] **Step 1: Failing tests** (synthetic polygons in a plain polar plane with an identity-like project/unproject pair): a circle ring of radius for colatitude 20° → all 360 edge latitudes ≈ 70.0; a circle offset from the pole → the profile is the farthest crossing (not the nearest); a ring with a hole inside → the hole does not change the outer edge; edge at meridian −180 and 179 are both present and neighbours differ by < 1° for a smooth ring (no seam); a meridian with no crossing → `90`. `latestSeptemberYear(fixture)` → 2026. CSV parse picks the extents for the 5 chosen years in the same order.
- [ ] **Step 2:** Run `npx vitest run tests/ice-geometry.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; entry downloads the 5 zips + the CSV, unzips with `fflate`, reads with `shapefile`, runs `edgeProfile`, writes `ice.json`, records the source (version `v4.0`, DOI read from the dataset page `https://nsidc.org/data/g02135`). Run `npm run data:ice`. Sanity check in the script: the 2012 mean edge latitude is lower than 1979's.
- [ ] **Step 4: Credit:** name "NSIDC Sea Ice Index (G02135), Version 4"; what = "September Arctic sea-ice extent outlines for 1979, 1990, 2000, 2012 and <latest>, simplified to the outer edge on each meridian (open water and islands inside the edge are not shown)"; the citation and DOI copied from the NSIDC page; licence wording from the page. Set `Credit.doi` and `Credit.fetchedAt` from `sources.json["nsidc-sea-ice"]`. Test: the rendered credit contains that DOI string, the fetch date and the word "simplified".
- [ ] **Step 5:** Run `npm test && npm run lint && npm run build`. Expected: PASS. Commit `feat(data): NSIDC September sea-ice edge profiles, source record and credit`.

### Task 13: History loaders

**Files:**
- Create: `lib/history/load.ts`
- Modify: `lib/history/types.ts` (nothing new; imports)
- Test: `tests/history-load.test.ts`

**Interfaces:**
- Consumes: `Co2Data`, `ForestData`, `TemperatureMeta`, `IceData` (Tasks 9–12).
- Produces:
  - `type HistoryKey = "co2" | "forest" | "temperature" | "ice"`
  - `loadHistory(key: "co2"): Promise<Co2Data>`, `("forest"): Promise<ForestData>`, `("ice"): Promise<IceData>`, `("temperature"): Promise<{ meta: TemperatureMeta; cells: Uint8Array }>` (`cells` = the `.bin` bytes re-encoded as `value + 128`, so 0 = nodata and 128 = 0 °C)
  - Results are cached per key (one fetch even for concurrent calls); a failed load is **not** cached (a retry fetches again) and rejects with `Error("history_unavailable:<key>")`. Validation: shape guards per type (arrays of equal length, finite numbers, `temperature.bin` length = `decades × 16200`).

- [ ] **Step 1: Failing tests** (`fetch` mocked): two concurrent `loadHistory("co2")` → one fetch; 404 → rejects `history_unavailable:co2` and the next call fetches again; JSON with mismatched array lengths → rejects; `temperature` with a short `.bin` → rejects; `temperature` ok → `cells[i] === raw[i] + 128` for a nodata (−128 → 0) and a 0 value (→ 128).
- [ ] **Step 2:** Run `npx vitest run tests/history-load.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement with `fetch("/data/<file>")`, no `cache: "no-store"` (files are static and immutable between deploys).
- [ ] **Step 4:** Run tests. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): lazy cached history loaders with validation`.

### Task 14: Story design (Designer, then Jack approves)

**Files:**
- Modify: `DESIGN.md` (new `## 13. Story`)

**Interfaces:**
- Produces, as exact values for Tasks 15–21: per chapter, the kicker, title and 1–2 short paragraphs **with placeholders** for data numbers (e.g. `{decadeAnomaly}`, `{iceExtent1979}`, `{ppmNow}`, `{lossPeakYear}`); the camera pose per chapter as `{ lat, lon, distance }` (distance in Earth radii, 1.6–4) and the intro pose; the temperature colour ramp (diverging, colour-blind-safe, stops for −2…+3 °C) with legend and "no data" appearance; ice outline/fill colours per year and the year label style; CO₂ chart style (axes, line, the Maunakea marker); forest chart style and the "Indonesia" marker/label (ring, no boundary); sticky stage layout at ≥ 1024 px (globe right, text left) and on mobile (globe on top, text below); chapter length in `svh`; the transition-zone share (default 25 % of a chapter) and easing; reduced-motion version (no scrub, jump cuts, static values); no-WebGL version (charts and text only).

- [ ] **Step 1:** Designer proposes the Story look as a short note with 2 options max (tokens from `DESIGN.md` §2–§4). Jack picks.
- [ ] **Step 2:** Write the chosen design into `DESIGN.md` §13 with the exact values above.
- [ ] **Step 3:** Commit `design: Story chapters`.

### Task 15: Story model — chapters, camera maths, GSAP

**Files:**
- Create: `lib/story/chapters.ts`, `lib/story/camera.ts`
- Modify: `package.json` (dep `gsap`)
- Test: `tests/story-camera.test.ts`, `tests/story-chapters.test.ts`

**Interfaces:**
- Consumes: `latLonToVector3` (`lib/geo.ts`), DESIGN.md §13 values.
- Produces:
  - `type CameraPose = { lat: number; lon: number; distance: number }`
  - `type ChapterId = "temperature" | "ice" | "co2" | "forest"`; `type Chapter = { id: ChapterId; kicker: string; title: string; paragraphs: string[]; pose: CameraPose }` (paragraphs hold the §13 placeholders); `CHAPTERS: Chapter[]` in the order temperature, ice, co2, forest; `INTRO_POSE: CameraPose`
  - `lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose` — latitude and distance linear, **longitude over the shortest arc** (170 → −170 passes through 180), result lon normalised to (−180, 180].
  - `poseAt(progress: number, chapters = CHAPTERS, transition = 0.25): CameraPose` — `progress` 0..N (N = chapters): inside chapter `i` the camera rests at its pose, and in the last `transition` share of the chapter it eases (smoothstep) to the next chapter's pose; clamps outside 0..N.
  - `poseToPosition(p: CameraPose): [number, number, number]` (= `latLonToVector3(p.lat, p.lon, p.distance)`)

- [ ] **Step 1:** `npm i gsap` (the licence was checked and recorded in Task 8 Step 1).
- [ ] **Step 2: Failing tests:** `lerpPose({lat:0,lon:170,distance:3},{lat:0,lon:-170,distance:3},0.5).lon` is `180` (or `-180`, same point) and never ≈ 0; `lerpPose(a,b,0)` equals `a`, `(a,b,1)` equals `b`; `poseAt(0.5)` equals chapter 0's pose; `poseAt(0.9)` is strictly between chapter 0 and 1 poses and `poseAt(1.0)` equals chapter 1's pose; `poseAt(-1)` and `poseAt(99)` clamp to the first and last poses; `poseToPosition` has length ≈ `distance`; `CHAPTERS.map(c => c.id)` equals the 4 ids in order; every `pose.distance` is within 1.6–4; no chapter text contains `/deforestation/i`.
- [ ] **Step 3:** Run `npx vitest run tests/story-camera.test.ts tests/story-chapters.test.ts`. Expected: FAIL.
- [ ] **Step 4:** Implement with the §13 values. Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): chapter model, shortest-arc camera poses, GSAP`.

### Task 16: Story shell — sticky stage, scroll progress, fallbacks

**Files:**
- Create: `components/story/StorySection.tsx`, `StoryStage.tsx`, `useStoryProgress.ts`
- Modify: `app/page.tsx` (`<LazyMount minHeight="…"><StorySection /></LazyMount>` between Hero and Explore, **inside** `<LiveDataProvider>` like Explore)
- Test: `tests/story-section.test.tsx`

**Interfaces:**
- Consumes: `CHAPTERS`, `poseAt`, `poseToPosition`, `LazyMount`, `useRenderMode`, `useNearViewport`, `Earth`, `Atmosphere`, `Stars`, `glFactory`, `globeBudget`; GSAP and ScrollTrigger via dynamic `import()` inside an effect.
- Produces:
  - `useStoryProgress(sectionRef, chapterRefs, opts: { enabled: boolean }): { progress: MutableRefObject<number>; active: number }` — `progress.current` (0..4) updated on every ScrollTrigger tick **without** a React state update; `active` (state) changes only when the chapter changes; with `enabled: false` no ScrollTrigger is created.
  - `<StorySection />` (client; `id="story"`, heading "How we got here"): one `<article>` per chapter (`min-height` from §13), all chapter text always in the DOM; sticky stage `<StoryStage progress active chapterLayers />` with the canvas.
  - `<StoryStage />` applies `poseToPosition(poseAt(progress.current))` and `lookAt(0,0,0)` in `useFrame`; `frameloop="demand"` while idle, `"always"` only while the progress changed in the last second.
  - Render rules: mode `static`/no WebGL 2 or `onError` → no canvas, text + charts only (Tasks 19–20 add them); reduced motion → `useStoryProgress({ enabled: false })`, the stage jumps to the active chapter's pose using IntersectionObserver (no scrub, no easing); `active` still switches.

- [ ] **Step 1: Failing tests** (GSAP and `StoryStage` mocked): all 4 chapter titles and paragraphs are in the DOM before any scroll; with reduced motion `matchMedia` true → `useStoryProgress` is called with `enabled: false` and no ScrollTrigger is created; render mode `static` → no `StoryStage` and the 4 chapters render; GSAP import rejecting → chapters still render, no throw; unmount kills the ScrollTrigger instances (spy `kill`).
- [ ] **Step 2:** Run `npx vitest run tests/story-section.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Implement per §13. Pure CSS sticky; no GSAP pinning. Reserve the section height from SSR (chapters × chapter height) so nothing shifts when it mounts.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. Expected: PASS; `/` First Load JS still ≤ 190,584 B gzip (README "v2 baseline", same method) (GSAP and the stage live in the lazy chunk; check the build output).
- [ ] **Step 5:** Commit `feat(story): sticky stage with scroll-driven camera and reduced-motion/no-WebGL paths`.

### Task 17: Chapter 1 — temperature layer

**Files:**
- Create: `components/story/layers/TemperatureLayer.tsx`, `lib/story/temperature.ts`
- Modify: `components/story/StoryStage.tsx` (render the layer while chapter 0 is active or fading), `lib/story/copy.ts` (create; temperature copy), `tests/story-section.test.tsx` (extend)
- Test: `tests/story-temperature.test.ts`

**Interfaces:**
- Consumes: `loadHistory("temperature")`, `TemperatureMeta`, `progress`, DESIGN.md §13 colour ramp.
- Produces:
  - `decadeFor(t: number, count: number): { from: number; to: number; mix: number }` — `t` = chapter progress 0..1 → two neighbouring decade indices and the blend.
  - `anomalyColor(c: number): [number, number, number]` — the §13 ramp, clamped at the ends.
  - `temperatureCopy(meta: TemperatureMeta): { decadeLabel(i: number): string; firstMean: string; lastMean: string }` (strings like `"+0.9 °C"`, from `globalMeanC`; sign always shown)
  - `<TemperatureLayer meta cells progress />`: `DataArrayTexture` (`RedFormat`, `UnsignedByteType`, nearest filter) of `cells` over the Earth, shader mixes two decades by `mix`, value 0 (nodata) is fully transparent.
  - Decade counter text beside the globe: `"1880s"` … `"2020s (to YYYY)"`; with reduced motion it shows the last decade statically.

- [ ] **Step 1: Failing tests:** `decadeFor(0, 15)` → `{from:0,to:0,mix:0}`; `decadeFor(1, 15)` → `{from:14,to:14,mix:0}`; `decadeFor(0.5, 15)` → `from` 6 or 7, `to = from+1`, `0 ≤ mix < 1`; `anomalyColor(-5)` equals `anomalyColor(-2)`; `anomalyColor(0)` is the neutral stop from §13; `temperatureCopy` of `globalMeanC = [-0.2, null, …, 0.95]` → `lastMean === "+1.0 °C"`-style string from the real last value, `firstMean` skips leading `null`; a decade with `null` mean shows "no global mean" and never "0.0 °C"; the text of chapter 1 contains the computed numbers, not a placeholder `{`.
- [ ] **Step 2:** Run `npx vitest run tests/story-temperature.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Load starts when chapter 0 is within one chapter of active (prefetch) via a `useEffect` calling `loadHistory`; on rejection the chapter shows "This chapter's data could not be loaded." and no layer.
- [ ] **Step 4:** Run `npm test && npm run lint`. Then `npm run dev` and look: Europe/North America tint warms toward the 2020s; Antarctica/oceans in the 1880s are untinted. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): temperature chapter with per-decade GISTEMP layer`.

### Task 18: Chapter 2 — sea-ice layer

**Files:**
- Create: `components/story/layers/IceLayer.tsx`, `lib/story/ice.ts`
- Modify: `components/story/StoryStage.tsx`, `lib/story/copy.ts` (ice copy), `tests/story-section.test.tsx` (extend)
- Test: `tests/story-ice.test.ts`

**Interfaces:**
- Consumes: `loadHistory("ice")`, `IceData`, `latLonToVector3`, `progress`, §13 colours.
- Produces:
  - `edgeAt(data: IceData, t: number): number[]` — `t` 0..1 across the years: linear interpolation of the 360 edge latitudes between the two surrounding years.
  - `yearLabelAt(data: IceData, t: number): number` — nearest year.
  - `capGeometry(edges: number[], radius: number): { positions: Float32Array; indices: Uint32Array }` — triangle fan from the pole (vertex 0 = lat 90) to the 360 edge points on the sphere, closed by wrapping the last to the first.
  - `iceCopy(data: IceData): { first: string; last: string; change: string }` (extent numbers in million km², from `extentMkm2`).
  - `<IceLayer data progress />` renders the cap (fill) plus the 1979 outline for reference, updating the geometry attribute in place per frame (no new geometry per frame).

- [ ] **Step 1: Failing tests:** `edgeAt(data, 0)` equals `edgeLatDeg[0]` and `edgeAt(data, 1)` the last year; `edgeAt(data, 0.5)` is the element-wise mean of the two middle years when `years.length` makes `0.5` fall on a boundary (use a 3-year fixture); `capGeometry` has `360 + 1` vertices and `360 * 3` indices, all vertices have length ≈ radius and no `NaN` (including edge `90` and `-180/179` meridians); last triangle references vertex 1 (closed, no seam); `iceCopy` strings contain `"7.05"` and the last year's value from the data and never "NaN".
- [ ] **Step 2:** Run `npx vitest run tests/story-ice.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; same load and failure behaviour as Task 17. Year label shows the year and "September extent: X million km²".
- [ ] **Step 4:** Run `npm test && npm run lint`. Then `npm run dev`: the cap shrinks from 1979 to the latest year, no visible seam at the date line. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): sea-ice chapter morphing real September NSIDC edges`.

### Task 19: Chapter 3 — CO₂ chart

**Files:**
- Create: `components/story/Co2Chart.tsx`, `lib/story/co2-path.ts`
- Modify: `components/story/StorySection.tsx`, `lib/story/copy.ts` (CO₂ copy), `tests/story-section.test.tsx` (extend)
- Test: `tests/story-co2.test.ts`

**Interfaces:**
- Consumes: `loadHistory("co2")`, `Co2Data`, `progress`, §13 chart style.
- Produces:
  - `buildPath(data: Co2Data, upTo: number, size: { w: number; h: number }): string` — SVG path of `ppm` (and a second path function for `trend`) drawn up to decimal year `upTo`; x domain = first to last `t`; y domain from the data's min/max with padding from §13; the path breaks (`M`) where consecutive months are > 1.5 months apart.
  - `co2Copy(data: Co2Data): { first: string; latest: string; note: string }` (`"315 ppm"` for the first full year, `"427.6 ppm"`-style latest with its month, and `siteChange.note` shortened per §13).
  - `<Co2Chart data progress />`: SVG chart beside the globe (no globe overlay), `role="img"` with an `aria-label` that states first and latest values; the Maunakea period marked.

- [ ] **Step 1: Failing tests:** `buildPath` for a 3-point series → `M x0 y0 L … ` with the first point at the left/bottom-appropriate edge and values inside `[0,w]×[0,h]`; `upTo` before the first `t` → empty string; a series with a 3-month gap → two `M` commands; `co2Copy` latest equals `data.latest.ppm` formatted to one decimal; the chart's `aria-label` contains the first and latest numbers; with reduced motion the chart renders fully drawn (`upTo` = last `t`).
- [ ] **Step 2:** Run `npx vitest run tests/story-co2.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement; no chart library (hand-written SVG). Camera for this chapter holds the §13 pose (no spatial claim).
- [ ] **Step 4:** Run `npm test && npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): CO2 chapter with Mauna Loa chart`.

### Task 20: Chapter 4 — tree cover loss in Indonesia

**Files:**
- Create: `components/story/ForestChart.tsx`, `components/story/layers/ForestMarker.tsx`, `lib/story/forest.ts`
- Modify: `components/story/StoryStage.tsx`, `components/story/StorySection.tsx`, `lib/story/copy.ts` (forest copy), `tests/story-section.test.tsx` (extend)
- Test: `tests/story-forest.test.ts`

**Interfaces:**
- Consumes: `loadHistory("forest")`, `ForestData`, `latLonToVector3`, §13 style.
- Produces:
  - `formatMha(ha: number): string` — hectares → `"1.2 Mha"` (one decimal; `< 0.05 Mha` shows `"<0.1 Mha"`).
  - `forestCopy(data: ForestData): { peakYear: number; peakLoss: string; firstYear: number; lastYear: number; lastLoss: string; caveat: string }` (`caveat` = the tree-cover-loss sentence from Task 10's credit, shared constant `TREE_COVER_LOSS_CAVEAT` in `lib/credits.ts`).
  - `<ForestChart data progress />`: bar chart (one bar per year), bars appear up to the scroll progress; `role="img"` with `aria-label`; below it a visually-hidden table of year/loss.
  - `<ForestMarker centroid />`: a ring (no boundary) at `centroid` on the globe with a label "Indonesia" (DOM label via `markerScreen`, or a sprite as in §13).

- [ ] **Step 1: Failing tests:** `formatMha(1_234_567)` → `"1.2 Mha"`; `formatMha(20_000)` → `"<0.1 Mha"`; `forestCopy` peak equals the argmax of `lossHa` and `firstYear`/`lastYear` equal the array ends; chapter text contains "tree cover loss" and never "deforestation"; the hidden table has `years.length` rows; with reduced motion all bars render.
- [ ] **Step 2:** Run `npx vitest run tests/story-forest.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Implement. Copy states the threshold and the dataset version from `sources.json`.
- [ ] **Step 4:** Run `npm test && npm run lint`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(story): tree cover loss chapter for Indonesia`.

### Task 21: Integration, accessibility and docs

**Files:**
- Modify: `app/page.tsx`, `components/hero/Hero.tsx` (only add `id="hero"` to its `<section>`; this and Task 6 are the only hero changes in v2), `README.md`, `lib/credits.ts` (only if a gap shows), `tests/credits.test.tsx`
- Test: `tests/story-a11y.test.tsx`

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Failing tests:** Home renders Hero, Story, Explore, Credits in that order (by landmark ids `hero`/`story`/`explore`/`credits`); every `CREDITS` entry from v2 has `fetchedAt` equal to its `sources.json` record; the credits page text contains the four citations' DOI/identifier strings from `sources.json`; the 4 chapter regions are labelled (`aria-labelledby`), each contains its numbers as text with the stage hidden (`aria-hidden`); render mode `static` → all four chapters show text and the CO₂/forest charts, no canvas; history fetches return 404 (mocked) → each chapter shows "This chapter's data could not be loaded." and Explore and Credits still render.
- [ ] **Step 2:** Run `npx vitest run tests/story-a11y.test.tsx tests/credits.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** Fix gaps found; README: what v2 adds, how to refresh data (`npm run data:all`, then commit), data sources and the note that history is committed, not fetched at build.
- [ ] **Step 4:** Run `npm test && npm run lint && npm run build`. Expected: PASS.
- [ ] **Step 5:** Commit `feat: wire Story and Explore, accessibility checks, docs`.

### Task 22: v2b gate (Reviewer, then Jack)

- [ ] **Step 1:** Reviewer: `/review` on the v2b commits, `npm run build && npm start`, `/qa` through all four chapters on desktop and mobile emulation, with reduced motion on, and with WebGL disabled.
- [ ] **Step 2:** Lighthouse mobile on the production build: Performance ≥ 80, A11y/BP/SEO = 100, CLS < 0.1; also record scroll smoothness (DevTools Performance, no long tasks > 100 ms while scrubbing) and that First Load JS of `/` is ≤ 190,584 B gzip (README "v2 baseline", same method).
- [ ] **Step 2b: GPU memory on mobile.** The page can hold 3 WebGL canvases (hero, Story, Explore). On a real or emulated mid-range phone, scroll the whole page and note memory (Chrome DevTools Memory/Performance monitor, GPU memory) and any context-lost or jank. If it is heavy, unmount the Story and Explore canvases when they are far from the viewport: `LazyMount`/`useNearViewport` already support `keep: false`; use it for the canvas only, keep the text and charts mounted; add a test that the canvas is removed when far and the chapter text stays. Report numbers either way.
- [ ] **Step 3:** Check data: `public/data` gzip total < 500 KB (test), `sources.json` has 4 entries with versions and fetch dates, credits show all four with citations, the word "deforestation" appears nowhere.
- [ ] **Step 4:** Check the Network panel: no `/data/*` request before a chapter is near the viewport; nothing from `/data/*` is requested by Explore or the hero.
- [ ] **Step 5:** Fix all P0/P1. Jack says "ok" before `/gstack-ship`.
