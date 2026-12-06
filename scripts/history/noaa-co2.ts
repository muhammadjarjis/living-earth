// npm run data:co2 — NOAA GML monthly mean CO2 at Mauna Loa → public/data/co2.json + sources.json.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { fetchToRaw } from "../lib/fetch-file.ts";
import { recordSource } from "../lib/sources.ts";
import { co2Header, parseCo2 } from "./parse-co2.ts";

const URL_CO2 = "https://gml.noaa.gov/webdata/ccgg/trends/co2/co2_mm_mlo.txt";
const OUT = fileURLToPath(new URL("../../public/data/co2.json", import.meta.url));
/** Copied from "How to reference content from this page" on gml.noaa.gov/ccgg/trends/data.html (2026-12-06). */
const CITATION =
  "Dr. Xin Lan, NOAA/GML (gml.noaa.gov/ccgg/trends/) and Dr. Ralph Keeling, Scripps Institution of Oceanography (scrippsco2.ucsd.edu/).";

const text = readFileSync(await fetchToRaw(URL_CO2, "co2_mm_mlo.txt"), "utf8");
const data = parseCo2(text);
const { version, licence } = co2Header(text);
writeFileSync(OUT, JSON.stringify(data));
recordSource("noaa-co2", {
  name: "NOAA Global Monitoring Laboratory",
  dataset: "Monthly mean CO2 at Mauna Loa Observatory (co2_mm_mlo.txt)",
  url: URL_CO2,
  version,
  doi: null,
  licence,
  citation: CITATION,
  fetchedAt: new Date().toISOString().slice(0, 10),
});
console.log(`co2: ${data.t.length} months, latest ${data.latest.t} = ${data.latest.ppm} ppm → ${OUT}`);
