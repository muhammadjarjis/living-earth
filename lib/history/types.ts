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
