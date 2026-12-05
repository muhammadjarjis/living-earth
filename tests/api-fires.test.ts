import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { GET, revalidate } from "../app/api/fires/route";

const csv = readFileSync(join(process.cwd(), "tests/fixtures/firms-viirs.csv"), "utf8");
const FAKE_KEY = "SECRET123";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function spyLogs() {
  return [
    vi.spyOn(console, "error").mockImplementation(() => {}),
    vi.spyOn(console, "warn").mockImplementation(() => {}),
    vi.spyOn(console, "log").mockImplementation(() => {}),
  ];
}

function expectKeyNotLogged(spies: ReturnType<typeof spyLogs>) {
  for (const spy of spies) {
    expect(JSON.stringify(spy.mock.calls.map((args) => args.map(String)))).not.toContain(FAKE_KEY);
  }
}

describe("GET /api/fires", () => {
  test("503 fires_unconfigured when the key is missing, without calling fetch", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", undefined);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET();

    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "fires_unconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test("200 with fires from FIRMS, key never in the body", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const fetchMock = vi.fn().mockResolvedValue(new Response(csv));
    vi.stubGlobal("fetch", fetchMock);

    const res = await GET();
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.source).toBe("NASA FIRMS");
    expect(body.items).toHaveLength(5);
    expect(new Date(body.fetchedAt).toISOString()).toBe(body.fetchedAt);
    expect(JSON.stringify(body)).not.toContain(FAKE_KEY);
  });

  test("fetches FIRMS with the key, a 10-min cache and a timeout signal", async () => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    const fetchMock = vi.fn().mockResolvedValue(new Response(csv));
    vi.stubGlobal("fetch", fetchMock);

    await GET();

    expect(revalidate).toBe(600);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `https://firms.modaps.eosdis.nasa.gov/api/area/csv/${FAKE_KEY}/VIIRS_SNPP_NRT/world/1`,
    );
    expect(init.next).toEqual({ revalidate: 600 });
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

  test.each([
    ["Invalid MAP_KEY. with status 200", () => Promise.resolve(new Response("Invalid MAP_KEY."))],
    ["an HTML error page", () => Promise.resolve(new Response("<html>Error</html>"))],
    ["an empty body", () => Promise.resolve(new Response(""))],
    ["status 500", () => Promise.resolve(new Response("oops", { status: 500 }))],
    [
      "a rejection that mentions the URL",
      () => Promise.reject(new Error(`fetch failed: https://firms.example/${FAKE_KEY}/x`)),
    ],
  ])("502 fires_unavailable on %s, key not leaked", async (_name, impl) => {
    vi.stubEnv("FIRMS_MAP_KEY", FAKE_KEY);
    vi.stubGlobal("fetch", vi.fn().mockImplementation(impl));
    const spies = spyLogs();

    const res = await GET();
    const text = await res.text();

    expect(res.status).toBe(502);
    expect(JSON.parse(text)).toEqual({ error: "fires_unavailable" });
    expect(text).not.toContain(FAKE_KEY);
    expectKeyNotLogged(spies);
  });
});
