// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { Co2Data, IceData, TemperatureMeta } from "../lib/history/types";

const co2: Co2Data = {
  t: [1958.2, 1958.3],
  ppm: [315.7, 317.4],
  trend: [314.4, 315.2],
  siteChange: { from: 2022.917, to: 2023.5, note: "Maunakea" },
  latest: { t: 1958.3, ppm: 317.4 },
};
const meta: TemperatureMeta = {
  decades: ["1880s", "2020s (to 2026)"],
  startYears: [1880, 2020],
  width: 180,
  height: 90,
  cellDeg: 2,
  baseline: "1951–1980",
  scale: 0.1,
  nodata: -128,
  lastYear: 2026,
  lastMonth: 10,
  globalMeanC: [-0.2, 1.1],
  file: "temperature.bin",
};
const ice: IceData = {
  years: [1979, 2026],
  extentMkm2: [7.05, 4.81],
  stepDeg: 1,
  startLonDeg: -180,
  edgeLatDeg: [Array(360).fill(70), Array(360).fill(78)],
};

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
let fetchMock: ReturnType<typeof vi.fn>;
// A fresh module per test: the loader caches per key at module level.
const load = async () => (await import("../lib/history/load")).loadHistory;

beforeEach(() => {
  vi.resetModules();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("loadHistory", () => {
  test("two concurrent loads of one key fetch once and share the result", async () => {
    fetchMock.mockResolvedValue(json(co2));
    const loadHistory = await load();
    const [a, b] = await Promise.all([loadHistory("co2"), loadHistory("co2")]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/data/co2.json");
    expect(a).toEqual(co2);
    expect(b).toBe(a);
  });

  test("a 404 rejects with history_unavailable:<key>, and is not cached", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 404 })).mockResolvedValueOnce(json(co2));
    const loadHistory = await load();
    await expect(loadHistory("co2")).rejects.toThrow("history_unavailable:co2");
    await expect(loadHistory("co2")).resolves.toEqual(co2);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("a network error rejects with history_unavailable:<key>", async () => {
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const loadHistory = await load();
    await expect(loadHistory("ice")).rejects.toThrow("history_unavailable:ice");
  });

  test("JSON with arrays of different lengths rejects", async () => {
    fetchMock.mockResolvedValue(json({ ...co2, trend: [314.4] }));
    const loadHistory = await load();
    await expect(loadHistory("co2")).rejects.toThrow("history_unavailable:co2");
  });

  test("a non-finite number rejects", async () => {
    fetchMock.mockResolvedValue(json({ ...ice, extentMkm2: [7.05, null] }));
    const loadHistory = await load();
    await expect(loadHistory("ice")).rejects.toThrow("history_unavailable:ice");
  });

  test("an ice profile that is not 360 meridians rejects", async () => {
    fetchMock.mockResolvedValue(json({ ...ice, edgeLatDeg: [Array(360).fill(70), Array(359).fill(78)] }));
    const loadHistory = await load();
    await expect(loadHistory("ice")).rejects.toThrow("history_unavailable:ice");
  });

  test("forest: years and lossHa of different lengths reject", async () => {
    fetchMock.mockResolvedValue(
      json({ region: "Indonesia", canopyThresholdPct: 30, years: [2001, 2002], lossHa: [1], centroid: { lat: -2, lon: 118 } }),
    );
    const loadHistory = await load();
    await expect(loadHistory("forest")).rejects.toThrow("history_unavailable:forest");
  });

  test("temperature: a short .bin rejects", async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith(".json") ? json(meta) : new Response(new Uint8Array(16200), { status: 200 }),
    );
    const loadHistory = await load();
    await expect(loadHistory("temperature")).rejects.toThrow("history_unavailable:temperature");
  });

  test("temperature: cells are the .bin bytes + 128 (nodata −128 → 0, 0 °C → 128)", async () => {
    const raw = new Int8Array(2 * 16200);
    raw[0] = -128;
    raw[1] = 0;
    raw[2] = 12;
    raw[3] = -5;
    fetchMock.mockImplementation(async (url: string) =>
      url.endsWith(".json") ? json(meta) : new Response(raw.buffer, { status: 200 }),
    );
    const loadHistory = await load();
    const { meta: m, cells } = await loadHistory("temperature");
    expect(m).toEqual(meta);
    expect(fetchMock).toHaveBeenCalledWith("/data/temperature.json");
    expect(fetchMock).toHaveBeenCalledWith("/data/temperature.bin");
    expect(cells).toBeInstanceOf(Uint8Array);
    expect(cells.length).toBe(2 * 16200);
    expect([cells[0], cells[1], cells[2], cells[3]]).toEqual([0, 128, 140, 123]);
  });
});

test("the committed public/data files pass the loader's validation", async () => {
  const { readFileSync } = await import("node:fs");
  fetchMock.mockImplementation(async (url: string) => new Response(readFileSync(`public${url}`), { status: 200 }));
  const loadHistory = await load();
  const [c, f, i, t] = await Promise.all(
    (["co2", "forest", "ice", "temperature"] as const).map((k) => loadHistory(k)),
  );
  expect(c).toBeTruthy();
  expect(f).toBeTruthy();
  expect(i).toBeTruthy();
  expect(t).toBeTruthy();
});
