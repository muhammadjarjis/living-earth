// npm run data:forest [-- --input <csv>] — annual tree cover loss in Indonesia → public/data/forest-indonesia.json
// + sources.json.
//
// Source (checked 2026-12-06, no API key needed): Global Forest Watch Data API, table
// gadm__tcl__iso_change, version v20260407 — the version the GFW dashboard pins for country tables
// (github.com/wri/gfw data/analysis-datasets-versions.json, "Use v20260407 for all TCL tables").
// SQL = the dashboard's own tree cover loss query (services/analysis-cached.js `loss`) for iso IDN at
// the dashboard's default canopy density threshold, 30 % (year-2000 tree cover). The underlying layer is
// UMD/Hansen tree cover loss v1.13 (2001–2025): the only version with 2025 data, per the
// umd_tree_cover_loss dataset metadata.
// --input <path> parses a CSV already on disk (same columns) instead of downloading.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { ForestData } from "../../lib/history/types.ts";
import { fetchToRaw } from "../lib/fetch-file.ts";
import { recordSource } from "../lib/sources.ts";
import { parseGfwLoss } from "./parse-gfw.ts";

const THRESHOLD_PCT = 30;
const TABLE_VERSION = "v20260407";
const SQL =
  'SELECT iso, umd_tree_cover_loss__year, SUM(umd_tree_cover_loss__ha) AS umd_tree_cover_loss__ha, SUM("gfw_gross_emissions_co2e_all_gases__Mg") AS "gfw_gross_emissions_co2e_all_gases__Mg" ' +
  `FROM data WHERE iso = 'IDN' AND umd_tree_cover_density_2000__threshold = ${THRESHOLD_PCT} ` +
  "GROUP BY umd_tree_cover_loss__year, iso ORDER BY umd_tree_cover_loss__year, iso";
const URL_GFW = `https://data-api.globalforestwatch.org/dataset/gadm__tcl__iso_change/${TABLE_VERSION}/download/csv?sql=${encodeURIComponent(SQL)}`;
const OUT = fileURLToPath(new URL("../../public/data/forest-indonesia.json", import.meta.url));
/** Copied from the `source` field of data-api.globalforestwatch.org/dataset/umd_tree_cover_loss (2026-12-06), Markdown removed. */
const CITATION =
  "Hansen, M. C., P. V. Potapov, R. Moore, M. Hancher, S. A. Turubanova, A. Tyukavina, D. Thau, S. V. Stehman, S. J. Goetz, T. R. Loveland, A. Kommareddy, A. Egorov, L. Chini, C. O. Justice, and J. R. G. Townshend. 2013. “High-Resolution Global Maps of 21st-Century Forest Cover Change.” Science 342 (15 November): 850–53. doi: 10.1126/science.1244693.";

const i = process.argv.indexOf("--input");
const input = i > 0 ? process.argv[i + 1] : undefined;
if (i > 0 && !input) throw new Error("--input needs a path");
const path = input ?? (await fetchToRaw(URL_GFW, "gfw-idn-tree-cover-loss.csv"));

const { years, lossHa } = parseGfwLoss(readFileSync(path, "utf8"));
const data: ForestData = {
  region: "Indonesia",
  canopyThresholdPct: THRESHOLD_PCT,
  years,
  lossHa: lossHa.map((v) => Math.round(v)),
  centroid: { lat: -2, lon: 118 },
};
writeFileSync(OUT, JSON.stringify(data));
recordSource("gfw-tree-cover-loss", {
  name: "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch",
  dataset: `Annual tree cover loss, Indonesia, canopy density ${THRESHOLD_PCT} % (GFW gadm__tcl__iso_change)`,
  url: URL_GFW,
  version: `GFW gadm__tcl__iso_change ${TABLE_VERSION}; UMD tree cover loss v1.13 (${years[0]}–${years[years.length - 1]})`,
  doi: "10.1126/science.1244693",
  licence: "CC BY 4.0",
  citation: CITATION,
  fetchedAt: new Date().toISOString().slice(0, 10),
});
console.log(`forest: ${years[0]}–${years[years.length - 1]}, ${years.length} years → ${OUT}`);
