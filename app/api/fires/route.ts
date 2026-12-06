import { unstable_cache } from "next/cache";
import {
  FIRMS_SOURCES,
  MAX_FIRES,
  capFires,
  firesFailureCooldown,
  isFirmsCsv,
  parseFirmsCsv,
} from "../../../lib/data/firms";
import { CACHE_OK, DATA_REVALIDATE_S, FIRES_FAILURE_CACHE, NO_STORE } from "../../../lib/data/http";
import type { FiresResponse } from "../../../lib/types";

// Rendered per request, so the build never calls FIRMS. The 10-min cache is unstable_cache below;
// never fetch's next.revalidate here (the raw CSV would enter the fetch cache, see fetchFires).
export const dynamic = "force-dynamic";
/** Worst case is the 15 s fetch budget below, plus parsing. */
export const maxDuration = 20;

const PER_SOURCE_TIMEOUT_MS = 8000;
const TOTAL_BUDGET_MS = 15_000;
const MIN_ATTEMPT_MS = 1000;

/**
 * Try FIRMS_SOURCES in order and return the first with ≥ 1 fire, parsed and capped, uncached.
 * The raw world CSV (several MB) must not enter Next's fetch data cache: entries over 2 MB make
 * Next log the full fetch URL, which holds the key. Logs name the source only (not secret),
 * never the URL, the key or a raw error. Total failure throws a fresh, generic error (no cause),
 * so it is never cached and carries no URL into Next's revalidation logs.
 */
async function fetchFires(): Promise<FiresResponse> {
  // Server-only secret: read here, never passed as an argument (args become the cache key).
  const key = encodeURIComponent(process.env.FIRMS_MAP_KEY ?? "");
  const deadline = Date.now() + TOTAL_BUDGET_MS;

  for (const satellite of FIRMS_SOURCES) {
    const timeoutMs = Math.min(PER_SOURCE_TIMEOUT_MS, deadline - Date.now());
    if (timeoutMs < MIN_ATTEMPT_MS) break;

    let csv: string;
    try {
      const res = await fetch(
        `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/${satellite}/world/1`,
        { cache: "no-store", signal: AbortSignal.timeout(timeoutMs) },
      );
      if (!res.ok) throw new Error();
      csv = await res.text();
    } catch {
      console.warn("fires source failed", satellite);
      continue;
    }

    const fires = parseFirmsCsv(csv);
    if (fires.length > 0) {
      return {
        items: capFires(fires, MAX_FIRES),
        fetchedAt: new Date().toISOString(),
        source: "NASA FIRMS",
        satellite,
      };
    }
    // A valid header with no rows is an empty source; anything else ("Invalid MAP_KEY.", HTML) failed.
    console.warn(isFirmsCsv(csv) ? "fires source empty" : "fires source failed", satellite);
  }
  throw new Error("fires_unavailable");
}

// Caches the small parsed result (≤ 4000 fires) for 10 min under a fixed key. "v2": the cached
// value gained `satellite`, so entries from the single-source version are never served.
const getFires = unstable_cache(fetchFires, ["firms-viirs-world-1d", "v2"], { revalidate: DATA_REVALIDATE_S });

export async function GET() {
  if (!process.env.FIRMS_MAP_KEY) {
    return Response.json({ error: "fires_unconfigured" }, { status: 503, headers: { "Cache-Control": NO_STORE } });
  }

  // Negative cache: a total failure < 60 s ago → answer at once, no FIRMS request.
  if (firesFailureCooldown.active()) return unavailable();

  try {
    const body = await getFires();
    firesFailureCooldown.reset();
    return Response.json(body, { headers: { "Cache-Control": CACHE_OK } });
  } catch {
    // Generic message only: the upstream URL and raw errors can contain the key.
    console.error("fires upstream failed");
    firesFailureCooldown.trip();
    return unavailable();
  }
}

function unavailable() {
  return Response.json({ error: "fires_unavailable" }, { status: 502, headers: { "Cache-Control": FIRES_FAILURE_CACHE } });
}
