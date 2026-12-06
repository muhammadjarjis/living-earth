import { unstable_cache } from "next/cache";
import { parseUsgsQuakes } from "../../../lib/data/usgs";
import { CACHE_OK, DATA_REVALIDATE_S, NO_STORE } from "../../../lib/data/http";
import type { LiveResponse, Quake } from "../../../lib/types";

// Rendered per request, so the build never calls USGS; the 10-min cache is unstable_cache below.
// (force-dynamic makes every fetch no-store, so fetch's next.revalidate would not cache here.)
export const dynamic = "force-dynamic";

const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";

async function fetchQuakes(): Promise<LiveResponse<Quake>> {
  const res = await fetch(USGS_URL, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`USGS ${res.status}`);
  return { items: parseUsgsQuakes(await res.json()), fetchedAt: new Date().toISOString(), source: "USGS" };
}

// Same pattern as /api/fires: the small parsed result is cached; a failure throws and is not cached.
const getQuakes = unstable_cache(fetchQuakes, ["usgs-2.5-day", "v1"], { revalidate: DATA_REVALIDATE_S });

export async function GET() {
  try {
    return Response.json(await getQuakes(), { headers: { "Cache-Control": CACHE_OK } });
  } catch (err) {
    console.error("quakes upstream failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "quakes_unavailable" }, { status: 502, headers: { "Cache-Control": NO_STORE } });
  }
}
