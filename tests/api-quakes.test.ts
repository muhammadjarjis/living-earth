import { afterEach, describe, expect, test, vi } from "vitest";
import { GET, revalidate } from "../app/api/quakes/route";
import fixture from "./fixtures/usgs-2.5-day.json";

const USGS_URL = "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("GET /api/quakes", () => {
  test("200 with parsed quakes from USGS", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(fixture));
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(2);
    expect(body.source).toBe("USGS");
    expect(new Date(body.fetchedAt).toISOString()).toBe(body.fetchedAt);
  });

  test("fetches USGS with a 10-min cache and a timeout signal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(fixture));
    vi.stubGlobal("fetch", fetchMock);

    await GET();

    expect(revalidate).toBe(600);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(USGS_URL);
    expect(init.next).toEqual({ revalidate: 600 });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  test("502 when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    const res = await GET();

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "quakes_unavailable" });
  });

  test("502 when USGS answers 500", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 500 })));

    const res = await GET();

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "quakes_unavailable" });
  });
});
