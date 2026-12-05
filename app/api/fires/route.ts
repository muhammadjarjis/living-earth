import { unstable_cache } from "next/cache";
import { MAX_FIRES, capFires, parseFirmsCsv } from "../../../lib/data/firms";
import type { Fire, LiveResponse } from "../../../lib/types";

export const revalidate = 600;

/**
 * Fetch + parse + cap, uncached. The raw world CSV (several MB) must not enter Next's
 * fetch data cache: entries over 2 MB make Next log the full fetch URL, which holds the key.
 * Failures throw a fresh, generic error (no cause) so they are never cached and
 * never carry the URL into Next's revalidation logs.
 */
async function fetchFires(): Promise<LiveResponse<Fire>> {
  // Server-only secret: read here, never passed as an argument (args become the cache key).
  const key = encodeURIComponent(process.env.FIRMS_MAP_KEY ?? "");
  try {
    const res = await fetch(
      `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/world/1`,
      { cache: "no-store", signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error();

    // FIRMS answers 200 with plain text (e.g. "Invalid MAP_KEY.") on errors, which parses to [].
    const fires = parseFirmsCsv(await res.text());
    if (fires.length === 0) throw new Error();

    return {
      items: capFires(fires, MAX_FIRES),
      fetchedAt: new Date().toISOString(),
      source: "NASA FIRMS",
    };
  } catch {
    throw new Error("fires_unavailable");
  }
}

// Caches the small parsed result (≤ 4000 fires) for 10 min under a fixed key.
const getFires = unstable_cache(fetchFires, ["firms-viirs-snpp-world-1d"], { revalidate: 600 });

export async function GET() {
  if (!process.env.FIRMS_MAP_KEY) {
    return Response.json({ error: "fires_unconfigured" }, { status: 503 });
  }

  try {
    return Response.json(await getFires());
  } catch {
    // Generic message only: the upstream URL and raw errors can contain the key.
    console.error("fires upstream failed");
    return Response.json({ error: "fires_unavailable" }, { status: 502 });
  }
}
