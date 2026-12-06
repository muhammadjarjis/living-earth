import { afterEach, describe, expect, test, vi } from "vitest";

const cacheCalls = vi.hoisted(() => [] as { keyParts: string[]; options: unknown }[]);
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>, keyParts: string[], options: unknown) => {
    cacheCalls.push({ keyParts, options });
    return fn;
  },
}));

import * as route from "../app/api/quakes/route";
import { CACHE_OK, NO_STORE } from "../lib/data/http";

const { GET } = route;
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
    expect(res.headers.get("Cache-Control")).toBe(CACHE_OK);
    expect(body.items).toHaveLength(2);
    expect(body.source).toBe("USGS");
    expect(new Date(body.fetchedAt).toISOString()).toBe(body.fetchedAt);
  });

  test("always dynamic; the parsed result is cached 10 min with unstable_cache (like fires)", () => {
    expect(route.dynamic).toBe("force-dynamic");
    expect("revalidate" in route).toBe(false);
    expect(cacheCalls).toHaveLength(1);
    expect(cacheCalls[0].options).toEqual({ revalidate: 600 });
  });

  test("fetches USGS uncached (no-store) with a timeout signal", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(fixture));
    vi.stubGlobal("fetch", fetchMock);

    await GET();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(USGS_URL);
    expect(init.cache).toBe("no-store");
    expect(init.next).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  test("502 when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network down")));

    const res = await GET();

    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe(NO_STORE);
    expect(await res.json()).toEqual({ error: "quakes_unavailable" });
  });

  test("502 when USGS answers 500", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("oops", { status: 500 })));

    const res = await GET();

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "quakes_unavailable" });
  });
});
