import type { Co2Data, ForestData, IceData, TemperatureMeta } from "./types";

export type HistoryKey = "co2" | "forest" | "temperature" | "ice";
export type TemperatureHistory = { meta: TemperatureMeta; cells: Uint8Array };
export type Loaded = { co2: Co2Data; forest: ForestData; ice: IceData; temperature: TemperatureHistory };

const CELLS_PER_DECADE = 180 * 90;

const finite = (a: unknown): a is number[] => Array.isArray(a) && a.every((n) => typeof n === "number" && Number.isFinite(n));
const sameLength = (...arrays: unknown[][]) => arrays.every((a) => a.length === arrays[0].length && a.length > 0);

function check(ok: boolean) {
  if (!ok) throw new Error("bad shape");
}

async function get(file: string): Promise<Response> {
  const res = await fetch(`/data/${file}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

const loaders: { [K in HistoryKey]: () => Promise<Loaded[K]> } = {
  async co2() {
    const d: Co2Data = await (await get("co2.json")).json();
    check(finite(d.t) && finite(d.ppm) && finite(d.trend) && sameLength(d.t, d.ppm, d.trend));
    check(Number.isFinite(d.latest?.t) && Number.isFinite(d.latest?.ppm) && typeof d.siteChange?.note === "string");
    return d;
  },
  async forest() {
    const d: ForestData = await (await get("forest-indonesia.json")).json();
    check(finite(d.years) && finite(d.lossHa) && sameLength(d.years, d.lossHa));
    check(Number.isFinite(d.canopyThresholdPct) && Number.isFinite(d.centroid?.lat) && Number.isFinite(d.centroid?.lon));
    return d;
  },
  async ice() {
    const d: IceData = await (await get("ice.json")).json();
    check(finite(d.years) && finite(d.extentMkm2) && sameLength(d.years, d.extentMkm2, d.edgeLatDeg ?? []));
    check(d.edgeLatDeg.every((e) => finite(e) && e.length === 360));
    return d;
  },
  async temperature() {
    const [meta, bin]: [TemperatureMeta, ArrayBuffer] = await Promise.all([
      get("temperature.json").then((r) => r.json()),
      get("temperature.bin").then((r) => r.arrayBuffer()),
    ]);
    check(Array.isArray(meta.decades) && meta.decades.length > 0 && meta.globalMeanC?.length === meta.decades.length);
    check(bin.byteLength === meta.decades.length * CELLS_PER_DECADE);
    // Int8 anomaly → byte + 128 for an R8 texture: 0 = no data, 128 = 0 °C.
    const raw = new Int8Array(bin);
    const cells = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) cells[i] = raw[i] + 128;
    return { meta, cells };
  },
};

const cache = new Map<HistoryKey, Promise<unknown>>();

/**
 * Fetch one committed history file (public/data/), validated, once per page: concurrent calls share
 * one request. A failure is not cached (the next call retries) and rejects "history_unavailable:<key>".
 */
export function loadHistory<K extends HistoryKey>(key: K): Promise<Loaded[K]> {
  let p = cache.get(key) as Promise<Loaded[K]> | undefined;
  if (!p) {
    p = loaders[key]().catch(() => {
      cache.delete(key);
      throw new Error(`history_unavailable:${key}`);
    }) as Promise<Loaded[K]>;
    cache.set(key, p);
  }
  return p;
}
