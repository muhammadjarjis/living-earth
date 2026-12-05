import { parseUsgsQuakes } from "../../../lib/data/usgs";
import type { LiveResponse, Quake } from "../../../lib/types";

export const revalidate = 600;

const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";

export async function GET() {
  try {
    const res = await fetch(USGS_URL, {
      next: { revalidate: 600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`USGS ${res.status}`);

    const body: LiveResponse<Quake> = {
      items: parseUsgsQuakes(await res.json()),
      fetchedAt: new Date().toISOString(),
      source: "USGS",
    };
    return Response.json(body);
  } catch (err) {
    console.error("quakes upstream failed:", err instanceof Error ? err.message : err);
    return Response.json({ error: "quakes_unavailable" }, { status: 502 });
  }
}
