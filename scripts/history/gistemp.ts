// npm run data:temperature [-- --input <file.nc or .nc.gz>] — NASA GISTEMP v4 gridded monthly anomalies
// (2° grid, 1200 km smoothing, GHCNv4 + ERSSTv5, base 1951–1980) → decade means in
// public/data/temperature.bin + temperature.json, and sources.json.
//
// File checked 2026-12-06 (NetCDF classic): variable `tempanomaly` short (time, lat, lon), units K,
// scale_factor 0.01, _FillValue 32767; `lat` −89…89 (south→north), `lon` −179…179; `time` in
// "days since 1800-01-01 00:00:00". The script re-checks all of this and stops if the file differs.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { NetCDFReader, type Attribute } from "netcdfjs";
import type { TemperatureMeta } from "../../lib/history/types.ts";
import { fetchToRaw, RAW_DIR } from "../lib/fetch-file.ts";
import { recordSource } from "../lib/sources.ts";
import {
  HEIGHT,
  WIDTH,
  decadeLabels,
  decadeMeans,
  globalMean,
  monthsFromUnits,
  toCellGrid,
} from "./parse-gistemp.ts";

const URL_NC = "https://data.giss.nasa.gov/pub/gistemp/gistemp1200_GHCNv4_ERSSTv5.nc.gz";
const OUT_BIN = fileURLToPath(new URL("../../public/data/temperature.bin", import.meta.url));
const OUT_JSON = fileURLToPath(new URL("../../public/data/temperature.json", import.meta.url));
/** Copied from "Citation and Image Credits" on https://data.giss.nasa.gov/gistemp/ (2026-12-06); 20YY-MM-DD = fetchedAt. */
const citation = (accessed: string) =>
  `GISTEMP Team, 2026: GISS Surface Temperature Analysis (GISTEMP), version 4. NASA Goddard Institute for Space Studies. Dataset accessed ${accessed} at https://data.giss.nasa.gov/gistemp/. ` +
  "Lenssen, N., G.A. Schmidt, M. Hendrickson, P. Jacobs, M. Menne, and R. Ruedy, 2024: A GISTEMPv4 observational uncertainty ensemble. J. Geophys. Res. Atmos., 129, no. 17, e2023JD040179, doi:10.1029/2023JD040179.";
/** Same section of the page: its only use/credit wording (there is no separate data licence statement). */
const LICENCE =
  'Graphics from these GISTEMP pages are subject to NASA Image and Media guidance. Per those guidelines, graphics you may create using the website tools here do not require permission for you to use elsewhere, but acknowledgment of their source should be given. Please credit "NASA\'s Goddard Institute for Space Studies" or, if space is limited, "NASA GISS/GISTEMP".';

const i = process.argv.indexOf("--input");
if (i > 0 && !process.argv[i + 1]) throw new Error("--input needs a path");
const path = i > 0 ? process.argv[i + 1] : await fetchToRaw(URL_NC, "gistemp1200_GHCNv4_ERSSTv5.nc.gz");
let bytes: Buffer = readFileSync(path);
if (path.endsWith(".gz")) {
  bytes = gunzipSync(bytes);
  writeFileSync(`${RAW_DIR}gistemp1200_GHCNv4_ERSSTv5.nc`, bytes);
}

const nc = new NetCDFReader(bytes);
// netcdfjs 4.0 types Variable.attributes as `[]`; at runtime it is Attribute[].
const attr = (v: string, name: string) =>
  (nc.variables.find((x) => x.name === v)?.attributes as Attribute[] | undefined)?.find((a) => a.name === name)?.value;
const global = (name: string) => String(nc.getAttribute(name) ?? "");
const t = nc.variables.find((v) => v.name === "tempanomaly");
const dims = t?.dimensions.map((d) => nc.dimensions[d].name).join(",");
if (dims !== "time,lat,lon") throw new Error(`tempanomaly dimensions: ${dims}`);
if (attr("tempanomaly", "units") !== "K") throw new Error("tempanomaly units are not K");
const history = global("history");
if (!history.includes("Base: 1951-1980")) throw new Error(`baseline not 1951-1980: ${history}`);

const lat = nc.getDataVariable("lat") as number[];
const lon = nc.getDataVariable("lon") as number[];
if (lat.length !== HEIGHT || lon.length !== WIDTH || lat[0] !== -89 || lon[0] !== -179)
  throw new Error(`unexpected grid: ${lat.length}×${lon.length} from lat ${lat[0]}, lon ${lon[0]}`);
const times = monthsFromUnits(nc.getDataVariable("time") as number[], String(attr("time", "units")));
const grid = toCellGrid(nc.getDataVariable("tempanomaly") as number[], lat, lon, times.length, {
  scale: Number(attr("tempanomaly", "scale_factor")),
  fill: Number(attr("tempanomaly", "_FillValue")),
});

const { decades, cells } = decadeMeans(grid, times, WIDTH, HEIGHT);
const last = times[times.length - 1];
const meta: TemperatureMeta = {
  decades: decadeLabels(decades, last.year, last.month),
  startYears: decades,
  width: WIDTH,
  height: HEIGHT,
  cellDeg: 2,
  baseline: "1951–1980",
  scale: 0.1,
  nodata: -128,
  lastYear: last.year,
  lastMonth: last.month,
  globalMeanC: cells.map((c) => {
    const g = globalMean(c, HEIGHT, WIDTH);
    return g === null ? null : Math.round(g * 100) / 100;
  }),
  file: "temperature.bin",
};
const bin = Buffer.concat(cells.map((c) => Buffer.from(c.buffer)));
if (bin.length !== decades.length * WIDTH * HEIGHT) throw new Error("temperature.bin has the wrong size");
writeFileSync(OUT_BIN, bin);
writeFileSync(OUT_JSON, JSON.stringify(meta));

const fetchedAt = new Date().toISOString().slice(0, 10);
recordSource("gistemp", {
  name: "NASA GISS/GISTEMP",
  dataset: "GISTEMP v4 gridded monthly surface temperature anomalies (gistemp1200_GHCNv4_ERSSTv5.nc)",
  url: URL_NC,
  version: `${global("title")}; ${history}`,
  doi: "10.1029/2023JD040179",
  licence: LICENCE,
  citation: citation(fetchedAt),
  fetchedAt,
});
console.log(
  `temperature: ${meta.decades[0]}–${meta.decades[meta.decades.length - 1]}, last ${last.year}-${last.month}; ` +
    `temperature.bin ${bin.length} B, ${gzipSync(bin, { level: 9 }).length} B gzip`,
);
