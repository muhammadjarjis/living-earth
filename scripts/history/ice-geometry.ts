// Pure helpers for the NSIDC sea-ice entry (scripts/history/nsidc-ice.ts). Unit-tested.

type Point = [x: number, y: number];
type Ring = Point[];

/**
 * Latitude (0.1°) of the outermost ice edge on each meridian lon = −180 + i, i = 0..359, or 90 when
 * no ring edge crosses it. Works in the projected polar plane, where every meridian is a straight
 * ray from the pole: intersect the ray with every ring edge and keep the farthest crossing.
 */
export function edgeProfile(
  rings: Ring[],
  project: (lon: number, lat: number) => Point,
  unproject: (x: number, y: number) => Point,
): number[] {
  const [ox, oy] = project(0, 90);
  return Array.from({ length: 360 }, (_, i) => {
    const [px, py] = project(-180 + i, 80);
    const dx = px - ox;
    const dy = py - oy;
    let far = -1;
    for (const ring of rings) {
      for (let k = 0; k + 1 < ring.length; k++) {
        const [ax, ay] = ring[k];
        const ex = ring[k + 1][0] - ax;
        const ey = ring[k + 1][1] - ay;
        const den = dx * ey - dy * ex;
        if (den === 0) continue; // edge parallel to the meridian
        const t = ((ax - ox) * ey - (ay - oy) * ex) / den;
        const s = ((ax - ox) * dy - (ay - oy) * dx) / den;
        if (t > 0 && s >= 0 && s <= 1 && t > far) far = t;
      }
    }
    if (far < 0) return 90;
    const lat = unproject(ox + far * dx, oy + far * dy)[1];
    return Math.round(lat * 10) / 10;
  });
}

/** Even-odd test: is the projected pole (origin) inside the ring? */
const containsOrigin = (ring: Ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > 0 !== yj > 0 && 0 < ((xj - xi) * -yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};

/**
 * Outer rings of the polygons that contain the pole: the main pack. Detached floes and coastal
 * fragments are left out, so a 0.05 Mkm² patch far south does not draw a spike to the pole.
 */
export const poleRings = (polygons: Ring[][]): Ring[] =>
  polygons.filter((p) => p.length > 0 && containsOrigin(p[0])).map((p) => p[0]);

/**
 * proj4 definition built from the .prj's own values. proj4 reads this ESRI WKT
 * ("Stereographic_North_Pole") as an oblique stereographic centred at 70° N, so it cannot be used as is.
 */
export function polarStereoDef(prj: string): string {
  if (!prj.includes('PROJECTION["Stereographic_North_Pole"]')) throw new Error("not a north polar stereographic .prj");
  const num = (key: string) => {
    // Older files write "standard_parallel_1",70; newer ones "Standard_Parallel_1",70.0.
    const m = prj.match(new RegExp(`PARAMETER\\["${key}",(-?[\\d.]+)\\]`, "i"));
    if (!m) throw new Error(`.prj has no ${key}`);
    return Number(m[1]);
  };
  const sph = prj.match(/SPHEROID\["[^"]*",([\d.]+),([\d.]+)\]/);
  if (!sph) throw new Error(".prj has no SPHEROID");
  return (
    `+proj=stere +lat_0=90 +lat_ts=${num("standard_parallel_1")} +lon_0=${num("central_meridian")} ` +
    `+x_0=${num("false_easting")} +y_0=${num("false_northing")} +a=${Number(sph[1])} +rf=${Number(sph[2])} +units=m +no_defs`
  );
}

/** Highest YYYY among `extent_N_YYYY09_polygon_v4.0.zip` names in the NSIDC directory listing. */
export function latestSeptemberYear(listingHtml: string): number {
  const years = [...listingHtml.matchAll(/extent_N_(\d{4})09_polygon_v4\.0\.zip/g)].map((m) => Number(m[1]));
  if (years.length === 0) throw new Error("no September polygon zips in the listing");
  return Math.max(...years);
}

/** September extents (million km²) from N_09_extent_v4.0.csv for `years`, in that order. */
export function septemberExtents(csv: string, years: number[]): number[] {
  const rows = new Map<number, number>();
  for (const line of csv.trim().split("\n").slice(1)) {
    const cols = line.split(",").map((c) => c.trim());
    rows.set(Number(cols[0]), Number(cols[4]));
  }
  return years.map((y) => {
    const v = rows.get(y);
    if (v === undefined || !Number.isFinite(v) || v <= 0) throw new Error(`no September extent for ${y}`);
    return v;
  });
}
