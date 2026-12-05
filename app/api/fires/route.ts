import { MAX_FIRES, capFires, parseFirmsCsv } from "../../../lib/data/firms";
import type { Fire, LiveResponse } from "../../../lib/types";

export const revalidate = 600;

export async function GET() {
  // Server-only secret: never put it in a response body or a log line.
  const key = process.env.FIRMS_MAP_KEY;
  if (!key) {
    return Response.json({ error: "fires_unconfigured" }, { status: 503 });
  }

  try {
    const res = await fetch(
      `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${key}/VIIRS_SNPP_NRT/world/1`,
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) throw new Error("bad status");

    // FIRMS answers 200 with plain text (e.g. "Invalid MAP_KEY.") on errors, which parses to [].
    const fires = parseFirmsCsv(await res.text());
    if (fires.length === 0) throw new Error("no fires parsed");

    const body: LiveResponse<Fire> = {
      items: capFires(fires, MAX_FIRES),
      fetchedAt: new Date().toISOString(),
      source: "NASA FIRMS",
    };
    return Response.json(body);
  } catch {
    // Generic message only: the upstream URL and raw errors can contain the key.
    console.error("fires upstream failed");
    return Response.json({ error: "fires_unavailable" }, { status: 502 });
  }
}
