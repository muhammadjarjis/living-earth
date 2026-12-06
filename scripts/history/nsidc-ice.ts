// npm run data:ice — NSIDC Sea Ice Index v4 (G02135): September Arctic extent polygons for 1979, 1990,
// 2000, 2012 and the latest year → outer-edge latitude per meridian in public/data/ice.json, plus the
// official extents (million km²) and sources.json.
//
// Files checked 2026-12-07: each zip holds .shp/.shx/.dbf/.prj/.cpg; the .prj is ESRI WKT
// "Stereographic_North_Pole" (Hughes 1980, standard_parallel_1 70, central_meridian −45). The main
// pack is the polygon around the pole (1979: 6.9 of 7.4 Mkm² in the plane); floes and coastal
// fragments are dropped (poleRings).
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { strFromU8, unzipSync } from "fflate";
import proj4 from "proj4";
import { open } from "shapefile";
import type { IceData } from "../../lib/history/types.ts";
import { fetchToRaw } from "../lib/fetch-file.ts";
import { recordSource } from "../lib/sources.ts";
import { edgeProfile, latestSeptemberYear, poleRings, polarStereoDef, septemberExtents } from "./ice-geometry.ts";

const BASE = "https://noaadata.apps.nsidc.org/NOAA/G02135/north/monthly";
const LISTING = `${BASE}/shapefiles/shp_extent/09_Sep/`;
const zipUrl = (y: number) => `${LISTING}extent_N_${y}09_polygon_v4.0.zip`;
const CSV_URL = `${BASE}/data/N_09_extent_v4.0.csv`;
const OUT = fileURLToPath(new URL("../../public/data/ice.json", import.meta.url));
const DOI = "10.7265/a98x-0f50";
/** Copied from "Data Citation and Acknowledgment" on https://nsidc.org/data/g02135/versions/4 (2026-12-07). */
const citation = (accessed: string) =>
  `Fetterer, F., Knowles, K., Meier, W. N., Savoie, M., Windnagel, A. K. & Stafford, T. (2025). Sea Ice Index. (G02135, Version 4). [Data Set]. Boulder, Colorado USA. National Snow and Ice Data Center. https://doi.org/${DOI}. September Arctic extent polygons and monthly extents. Date Accessed ${accessed}.`;
/** The dataset page has no licence statement; it marks the data free to access and makes citation a condition of use. */
const LICENCE =
  'Free to access (the dataset page marks it "isAccessibleForFree"). "As a condition of using these data, you must cite the use of this data set."';

type Ring = [number, number][];

const listing = readFileSync(await fetchToRaw(LISTING, "nsidc-sep-listing.html"), "utf8");
const years = [1979, 1990, 2000, 2012, latestSeptemberYear(listing)];
const extentMkm2 = septemberExtents(readFileSync(await fetchToRaw(CSV_URL, "N_09_extent_v4.0.csv"), "utf8"), years);

const edgeLatDeg: number[][] = [];
for (const y of years) {
  const files = unzipSync(readFileSync(await fetchToRaw(zipUrl(y), `extent_N_${y}09_polygon_v4.0.zip`)));
  const name = (ext: string) => {
    const key = Object.keys(files).find((k) => k.endsWith(ext));
    if (!key) throw new Error(`${y}: zip has no ${ext}`);
    return files[key];
  };
  const p = proj4(polarStereoDef(strFromU8(name(".prj"))), "EPSG:4326");
  const shp = name(".shp");
  const source = await open(shp.buffer.slice(shp.byteOffset, shp.byteOffset + shp.byteLength));
  const polygons: Ring[][] = [];
  for (let r = await source.read(); !r.done; r = await source.read()) {
    const g = r.value.geometry;
    if (g.type === "Polygon") polygons.push(g.coordinates as Ring[]);
    else if (g.type === "MultiPolygon") polygons.push(...(g.coordinates as Ring[][]));
  }
  const rings = poleRings(polygons);
  if (rings.length === 0) throw new Error(`${y}: no polygon around the pole`);
  edgeLatDeg.push(
    edgeProfile(
      rings,
      (lon, lat) => p.inverse([lon, lat]) as [number, number],
      (x, yy) => p.forward([x, yy]) as [number, number],
    ),
  );
}

const meanEdge = (i: number) => edgeLatDeg[i].reduce((a, b) => a + b, 0) / 360;
if (!(meanEdge(years.indexOf(2012)) > meanEdge(0)))
  throw new Error("sanity: the 2012 edge should lie farther north (higher mean latitude) than 1979's");

const data: IceData = { years, extentMkm2, stepDeg: 1, startLonDeg: -180, edgeLatDeg };
writeFileSync(OUT, JSON.stringify(data));

const fetchedAt = new Date().toISOString().slice(0, 10);
recordSource("nsidc-sea-ice", {
  name: "NSIDC Sea Ice Index (G02135), Version 4",
  dataset: "September Arctic sea-ice extent polygons (shp_extent/09_Sep) and N_09_extent_v4.0.csv",
  url: "https://nsidc.org/data/g02135/versions/4",
  version: "v4.0",
  doi: DOI,
  licence: LICENCE,
  citation: citation(fetchedAt),
  fetchedAt,
});
console.log(
  `ice: ${years.join(", ")}; extents ${extentMkm2.join(", ")} Mkm²; mean edge ` +
    years.map((y, i) => `${y} ${meanEdge(i).toFixed(1)}°`).join(", "),
);
