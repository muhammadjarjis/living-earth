/** One key per historical dataset in public/data/sources.json. */
export type SourceKey = "noaa-co2" | "gfw-tree-cover-loss" | "gistemp" | "nsidc-sea-ice";

/**
 * Where a committed data file came from. `fetchedAt` is YYYY-MM-DD; `doi` is null when the source
 * has none. Citation text is copied from the source's own page, never written from memory.
 */
export type SourceMeta = {
  name: string;
  dataset: string;
  url: string;
  version: string;
  doi: string | null;
  licence: string;
  citation: string;
  fetchedAt: string;
};

/**
 * public/data/co2.json. `t` = decimal year, `ppm` = monthly mean, `trend` = de-seasonalised (all
 * equal length). `siteChange`: months measured at Maunakea after the Mauna Loa eruption, with the
 * source's own note.
 */
export type Co2Data = {
  t: number[];
  ppm: number[];
  trend: number[];
  siteChange: { from: number; to: number; note: string };
  latest: { t: number; ppm: number };
};

/**
 * public/data/forest-indonesia.json. Annual tree cover loss in hectares (`years` and `lossHa` equal
 * length, years contiguous) at one canopy-density threshold. `centroid` is a camera/marker anchor,
 * not a boundary.
 */
export type ForestData = {
  region: "Indonesia";
  canopyThresholdPct: number;
  years: number[];
  lossHa: number[];
  centroid: { lat: number; lon: number };
};

/**
 * public/data/temperature.json, describing temperature.bin: `decades.length × height × width` Int8
 * values, decade-major, rows north→south, columns west→east; value × `scale` = anomaly in °C vs the
 * baseline, `nodata` = no data (never 0 °C). The last label is "2020s (to YYYY)" while that decade is partial.
 */
export type TemperatureMeta = {
  decades: string[];
  startYears: number[];
  width: 180;
  height: 90;
  cellDeg: 2;
  baseline: "1951–1980";
  scale: 0.1;
  nodata: -128;
  lastYear: number;
  lastMonth: number;
  globalMeanC: (number | null)[];
  file: "temperature.bin";
};
