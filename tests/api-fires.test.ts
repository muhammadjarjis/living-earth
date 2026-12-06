import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";

// Next's data cache does not exist in Vitest: record how unstable_cache is configured
// and call the wrapped function directly.
const cacheCalls = vi.hoisted(
  () => [] as { fn: () => Promise<unknown>; keyParts: string[]; options: unknown }[],
);
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>, keyParts: string[], options: unknown) => {
    cacheCalls.push({ fn, keyParts, options });
    return fn;
  },
}));

import * as route from "../app/api/fires/route";
import { CACHE_OK, FIRES_FAILURE_CACHE, NO_STORE } from "../lib/data/http";

const { GET, maxDuration } = route;
import { FIRMS_SOURCES, firesFailureCooldown } from "../lib/data/firms";

const csv = readFileSync(join(process.cwd(), "tests/fixtures/firms-viirs.csv"), "utf8");
const FAKE_KEY = "SECRET123";
const HEADER_ONLY = csv.split("\n")[0] + "\n";
const urlFor = (source: string) =>
  `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${FAKE_KEY}/${source}/world/1`;
const sourceOf = (url: string) => url.split("/")[7];

afterEach(() => {
  firesFailureCooldown.reset();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function spyLogs() {
  return {
    error: vi.spyOn(console, "error").mockImplementation(() => {}),
    warn: vi.spyOn(console, "warn").mockImplementation(() => {}),
    log: vi.spyOn(console, "log").mockImplementation(() => {}),
  };
}

function expectKeyNotLogged(spies: ReturnType<typeof spyLogs>) {
  for (const spy of Object.values(spies)) {
    expect(JSON.stringify(spy.mock.calls.map((args) => args.map(String)))).not.toContain(FAKE_KEY);
  }
}

describe("GET /api/fires", () => {
  test("always dynamic (the build never calls FIRMS), no segment revalidate to clash with it", () => {
    expect(route.dynamic).toBe("force-dynamic");
    expect("revalidate" in route).toBe(false);
  });

  test("caches the parsed result for 10 min under a fixed key, never the map key", () => {
    expect(cacheCalls).toHaveLength(1);
    expect(cacheCalls[0].options).toEqual({ revalidate: 600 });
    expect(cacheCalls[0].keyParts.length).toBeGreaterThan(0);
    expect(JSON.stringify(cacheCalls[0])).not.toContain(FAKE_KEY);
  });

  test("503 fires_unconfigured when the key is missing, without calling fetch", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET();

    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe(NO_STORE);
    expect(await res.json()).toEqual({ error: "fires_unconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("200 with fires from FIRMS, key never in the body", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(csv)));

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe(CACHE_OK);
    expect(body.source).toBe("NASA FIRMS");
    expect(body.items).toHaveLength(5);
    expect(new Date(body.fetchedAt).toISOString()).toBe(body.fetchedAt);
    expect(JSON.stringify(body)).not.toContain(FAKE_KEY);
  });

  test("fetches FIRMS uncached (no-store) with the encoded key and a timeout signal", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", "a/b c");
    const fetchMock = vi.fn().mockResolvedValue(new Response(csv));
    vi.stubGlobal("fetch", fetchMock);

    await GET();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      "https://firms.modaps.eosdis.nasa.gov/api/area/csv/a%2Fb%20c/VIIRS_NOAA20_NRT/world/1",
    );
    expect(init.cache).toBe("no-store");
    expect(init.next).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  test("caps the response to MAX_FIRES by highest frp", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const [header, row] = csv.split("\n");
    const rows = Array.from({ length: 4005 }, (_, i) => row.replace(",12.5,D", `,${i},D`));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response([header, ...rows].join("\n"))));

    const body = await (await GET()).json();

    expect(body.items).toHaveLength(4000);
    expect(body.items[0].frp).toBe(4004);
    expect(body.items[3999].frp).toBe(5);
  });

  const failures: [string, () => Promise<Response>][] = [
    ["Invalid MAP_KEY. with status 200", () => Promise.resolve(new Response("Invalid MAP_KEY."))],
    ["an HTML error page", () => Promise.resolve(new Response("<html>Error</html>"))],
    ["an empty body", () => Promise.resolve(new Response(""))],
    ["status 500", () => Promise.resolve(new Response("oops", { status: 500 }))],
    [
      "a rejection that mentions the URL",
      () => Promise.reject(new Error(`fetch failed: https://firms.example/${FAKE_KEY}/x`)),
    ],
  ];

  test.each(failures)("502 fires_unavailable on %s, key not leaked", async (_name, impl) => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(impl));
    const spies = spyLogs();

    const res = await GET();
    const text = await res.text();

    expect(res.status).toBe(502);
    expect(JSON.parse(text)).toEqual({ error: "fires_unavailable" });
    expect(text).not.toContain(FAKE_KEY);
    expect(spies.error).toHaveBeenCalledWith("fires upstream failed");
    expectKeyNotLogged(spies);
  });

  test.each(failures)(
    "the cached function throws a generic error on %s, so the failure is not cached",
    async (_name, impl) => {
      vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
      vi.stubGlobal("fetch", vi.fn().mockImplementation(impl));

      const err = await cacheCalls[0].fn().then(
        () => null,
        (e: unknown) => e,
      );

      expect(err).toBeInstanceOf(Error);
      expect((err as Error).message).toBe("fires_unavailable");
      expect((err as Error).cause).toBeUndefined();
      expect(String((err as Error).stack)).not.toContain(FAKE_KEY);
    },
  );
});

describe("GET /api/fires — falls back across VIIRS sources", () => {
  /** fetch mock answering per source; unknown sources fail the test. */
  function stubSources(bySource: Record<string, () => Promise<Response>>) {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      const answer = bySource[sourceOf(url)];
      if (!answer) throw new Error(`unexpected source ${sourceOf(url)}`);
      return answer();
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }
  const ok = () => Promise.resolve(new Response(csv));
  const empty = () => Promise.resolve(new Response(HEADER_ONLY));
  const calledSources = (fetchMock: ReturnType<typeof vi.fn>) =>
    fetchMock.mock.calls.map(([url]) => sourceOf(url as string));

  test("source order is NOAA-20 → NOAA-21 → Suomi NPP, and the route allows 20 s", () => {
    expect(FIRMS_SOURCES).toEqual(["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT", "VIIRS_SNPP_NRT"]);
    expect(maxDuration).toBe(20);
  });

  test("first source has data → uses it and calls fetch exactly once", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const fetchMock = stubSources({ VIIRS_NOAA20_NRT: ok });

    const body = await (await GET()).json();

    expect(calledSources(fetchMock)).toEqual(["VIIRS_NOAA20_NRT"]);
    expect(body).toMatchObject({ source: "NASA FIRMS", satellite: "VIIRS_NOAA20_NRT" });
    expect(body.items).toHaveLength(5);
  });

  test("first source header only → falls back to the second", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const spies = spyLogs();
    const fetchMock = stubSources({ VIIRS_NOAA20_NRT: empty, VIIRS_NOAA21_NRT: ok });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      urlFor("VIIRS_NOAA20_NRT"),
      urlFor("VIIRS_NOAA21_NRT"),
    ]);
    expect(body).toMatchObject({ source: "NASA FIRMS", satellite: "VIIRS_NOAA21_NRT" });
    expect(body.items).toHaveLength(5);
    expect(spies.warn).toHaveBeenCalledWith("fires source empty", "VIIRS_NOAA20_NRT");
    expectKeyNotLogged(spies);
  });

  test("first and second header only → third", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    spyLogs();
    const fetchMock = stubSources({ VIIRS_NOAA20_NRT: empty, VIIRS_NOAA21_NRT: empty, VIIRS_SNPP_NRT: ok });

    const body = await (await GET()).json();

    expect(calledSources(fetchMock)).toEqual([...FIRMS_SOURCES]);
    expect(body.satellite).toBe("VIIRS_SNPP_NRT");
  });

  test("all three header only → 502 fires_unavailable", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const spies = spyLogs();
    const fetchMock = stubSources({ VIIRS_NOAA20_NRT: empty, VIIRS_NOAA21_NRT: empty, VIIRS_SNPP_NRT: empty });

    const res = await GET();

    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "fires_unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(spies.error).toHaveBeenCalledWith("fires upstream failed");
  });

  const firstFailures: [string, () => Promise<Response>][] = [
    ["status 500", () => Promise.resolve(new Response("oops", { status: 500 }))],
    ["a rejection", () => Promise.reject(new Error(`fetch failed ${urlFor("VIIRS_NOAA20_NRT")}`))],
    ["Invalid MAP_KEY. with status 200", () => Promise.resolve(new Response("Invalid MAP_KEY."))],
    ["an HTML page", () => Promise.resolve(new Response("<html>Error</html>"))],
  ];

  test.each(firstFailures)("first source fails with %s → still tries the next", async (_n, fail) => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const spies = spyLogs();
    const fetchMock = stubSources({ VIIRS_NOAA20_NRT: fail, VIIRS_NOAA21_NRT: ok });

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(calledSources(fetchMock)).toEqual(["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"]);
    expect(body.satellite).toBe("VIIRS_NOAA21_NRT");
    expect(spies.warn).toHaveBeenCalledWith("fires source failed", "VIIRS_NOAA20_NRT");
    expectKeyNotLogged(spies);
  });

  test("first source times out → the next source is tried", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    spyLogs();
    // The first timeout signal fires at once; later ones are real.
    vi.spyOn(AbortSignal, "timeout").mockImplementationOnce(() => {
      const c = new AbortController();
      queueMicrotask(() => c.abort(new DOMException("timed out", "TimeoutError")));
      return c.signal;
    });
    const hangUntilAborted = (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => init.signal?.addEventListener("abort", () => reject(init.signal?.reason)));
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(hangUntilAborted)
      .mockImplementation(() => Promise.resolve(new Response(csv)));
    vi.stubGlobal("fetch", fetchMock);

    const body = await (await GET()).json();

    expect(calledSources(fetchMock)).toEqual(["VIIRS_NOAA20_NRT", "VIIRS_NOAA21_NRT"]);
    expect(body.satellite).toBe("VIIRS_NOAA21_NRT");
  });

  test("time budget: 8 s per source, 15 s in total, no source started with < 1 s left", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
      spyLogs();
      const timeouts: number[] = [];
      vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
        timeouts.push(ms);
        return new AbortController().signal;
      });
      // Every source "hangs" for its whole timeout, then fails.
      const fetchMock = vi.fn().mockImplementation(() => {
        vi.setSystemTime(Date.now() + timeouts[timeouts.length - 1]);
        return Promise.reject(new DOMException("timed out", "TimeoutError"));
      });
      vi.stubGlobal("fetch", fetchMock);

      const res = await GET();

      expect(res.status).toBe(502);
      expect(timeouts).toEqual([8000, 7000]); // the third would have 0 ms left, so it is skipped
      expect(fetchMock).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  test("cap 4000 by highest frp still applies to a fallback source", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    spyLogs();
    const [header, row] = csv.split("\n");
    const rows = Array.from({ length: 4005 }, (_, i) => row.replace(",12.5,D", `,${i},D`));
    const big = () => Promise.resolve(new Response([header, ...rows].join("\n")));
    stubSources({ VIIRS_NOAA20_NRT: empty, VIIRS_NOAA21_NRT: big });

    const body = await (await GET()).json();

    expect(body.items).toHaveLength(4000);
    expect(body.items[0].frp).toBe(4004);
    expect(body.satellite).toBe("VIIRS_NOAA21_NRT");
  });
});

describe("GET /api/fires — 60 s negative cache after a total failure", () => {
  const empty = () => Promise.resolve(new Response(HEADER_ONLY));
  const ok = () => Promise.resolve(new Response(csv));

  function setup() {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 6, 12, 0));
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    return spyLogs();
  }

  test("all sources fail → 502 with a 60 s CDN cache; within 60 s no fetch at all", async () => {
    const spies = setup();
    const fetchMock = vi.fn().mockImplementation(empty);
    vi.stubGlobal("fetch", fetchMock);

    const first = await GET();
    expect(first.status).toBe(502);
    expect(first.headers.get("Cache-Control")).toBe(FIRES_FAILURE_CACHE);
    expect(fetchMock).toHaveBeenCalledTimes(3);

    vi.setSystemTime(Date.now() + 59_000);
    const second = await GET();
    expect(second.status).toBe(502);
    expect(await second.json()).toEqual({ error: "fires_unavailable" });
    expect(second.headers.get("Cache-Control")).toBe(FIRES_FAILURE_CACHE);
    expect(fetchMock).toHaveBeenCalledTimes(3); // no new FIRMS request
    expectKeyNotLogged(spies);
  });

  test("after 60 s it tries FIRMS again, and a success clears the cooldown", async () => {
    setup();
    const fetchMock = vi.fn().mockImplementation(empty);
    vi.stubGlobal("fetch", fetchMock);
    await GET();

    vi.setSystemTime(Date.now() + 60_000);
    fetchMock.mockImplementation(ok);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(4);

    // Cleared: a new failure right after is fetched for real, not short-circuited.
    fetchMock.mockImplementation(empty);
    await GET();
    expect(fetchMock).toHaveBeenCalledTimes(7);
  });

  test("a success still in flight when another request failed clears the cooldown", async () => {
    setup();
    let releaseA: (r: Response) => void = () => {};
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Response>((resolve) => (releaseA = resolve)))
      .mockImplementation(empty);
    vi.stubGlobal("fetch", fetchMock);

    const a = GET(); // request A: waits on NOAA-20
    expect((await GET()).status).toBe(502); // request B: all three empty → cooldown starts
    releaseA(new Response(csv));
    expect((await a).status).toBe(200); // A succeeds → cooldown cleared

    fetchMock.mockImplementation(ok);
    const calls = fetchMock.mock.calls.length;
    expect((await GET()).status).toBe(200);
    expect(fetchMock.mock.calls.length).toBe(calls + 1); // fetched, not short-circuited
  });

  test("the missing-key 503 is never negative-cached and does not start a cooldown", async () => {
    setup();
    vi.stubEnv("FIRMS_MAP_KEY", undefined);
    const res = await GET();
    expect(res.status).toBe(503);
    expect(res.headers.get("Cache-Control")).toBe(NO_STORE);

    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const fetchMock = vi.fn().mockImplementation(ok);
    vi.stubGlobal("fetch", fetchMock);
    expect((await GET()).status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("the cached function still throws during a total failure (nothing poisoned in the cache)", async () => {
    setup();
    vi.stubGlobal("fetch", vi.fn().mockImplementation(empty));
    await expect(cacheCalls[0].fn()).rejects.toThrow("fires_unavailable");
  });
});
