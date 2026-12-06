/** Output grid: 2° cells, 90 rows north→south (row 0 = lat 89 centre), 180 columns west→east (col 0 = lon −179). */
export const WIDTH = 180;
export const HEIGHT = 90;
export const NODATA = -128;

export function cellIndex(lat: number, lon: number): number {
  const row = Math.min(HEIGHT - 1, Math.max(0, Math.floor((90 - lat) / 2)));
  const col = Math.min(WIDTH - 1, Math.max(0, Math.floor((lon + 180) / 2)));
  return row * WIDTH + col;
}

/**
 * NetCDF `time × lat × lon` raw values → Float32Array, month-major, cells ordered by `index` (default
 * `cellIndex`), in °C. The fill value becomes NaN — never 0, so a missing cell cannot pass as a 0 °C anomaly.
 */
export function toCellGrid(
  raw: ArrayLike<number>,
  lat: ArrayLike<number>,
  lon: ArrayLike<number>,
  months: number,
  { scale, fill }: { scale: number; fill: number },
  index: (lat: number, lon: number) => number = cellIndex,
): Float32Array {
  const n = lat.length * lon.length;
  if (raw.length !== months * n) throw new Error(`grid: expected ${months * n} values, got ${raw.length}`);
  const map = new Int32Array(n);
  const seen = new Uint8Array(n);
  for (let j = 0; j < lat.length; j++)
    for (let i = 0; i < lon.length; i++) {
      const c = index(lat[j], lon[i]);
      if (c < 0 || c >= n || seen[c]) throw new Error(`grid: cell ${c} for lat ${lat[j]}, lon ${lon[i]}`);
      seen[c] = 1;
      map[j * lon.length + i] = c;
    }
  const out = new Float32Array(months * n);
  for (let m = 0; m < months; m++) {
    const o = m * n;
    for (let k = 0; k < n; k++) {
      const v = raw[o + k];
      out[o + map[k]] = v === fill ? NaN : v * scale;
    }
  }
  return out;
}

/**
 * Per decade and cell: mean of the months present, ×10, rounded, clamped to ±127. A cell present in
 * fewer than `minCoverage` of that decade's months (as listed in `times`) is NODATA (−128).
 */
export function decadeMeans(
  monthly: Float32Array,
  times: { year: number }[],
  width: number,
  height: number,
  minCoverage = 0.5,
): { decades: number[]; cells: Int8Array[] } {
  const n = width * height;
  if (monthly.length !== times.length * n) throw new Error("decadeMeans: monthly length does not match times");
  const decades: number[] = [];
  const cells: Int8Array[] = [];
  let m = 0;
  while (m < times.length) {
    const decade = Math.floor(times[m].year / 10) * 10;
    const sum = new Float64Array(n);
    const count = new Uint16Array(n);
    let total = 0;
    for (; m < times.length && Math.floor(times[m].year / 10) * 10 === decade; m++, total++) {
      const o = m * n;
      for (let c = 0; c < n; c++) {
        const v = monthly[o + c];
        if (!Number.isNaN(v)) {
          sum[c] += v;
          count[c]++;
        }
      }
    }
    if (decades.length && decade <= decades[decades.length - 1]) throw new Error("decadeMeans: times not ascending");
    const out = new Int8Array(n).fill(NODATA);
    for (let c = 0; c < n; c++)
      if (count[c] > 0 && count[c] >= minCoverage * total)
        out[c] = Math.max(-127, Math.min(127, Math.round((sum[c] / count[c]) * 10)));
    decades.push(decade);
    cells.push(out);
  }
  return { decades, cells };
}

/** cos(latitude)-weighted mean in °C over cells that have data; null when none do. */
export function globalMean(cells: Int8Array, height: number, width: number): number | null {
  const deg = 180 / height;
  let sum = 0;
  let weight = 0;
  for (let r = 0; r < height; r++) {
    const w = Math.cos(((90 - deg * (r + 0.5)) * Math.PI) / 180);
    for (let c = 0; c < width; c++) {
      const v = cells[r * width + c];
      if (v === NODATA) continue;
      sum += w * v * 0.1;
      weight += w;
    }
  }
  return weight > 0 ? sum / weight : null;
}

/** CF time values in "days since YYYY-MM-DD[ hh:mm:ss]" → calendar year and month (UTC). */
export function monthsFromUnits(values: ArrayLike<number>, units: string): { year: number; month: number }[] {
  const m = /^days since (\d{4})-(\d{2})-(\d{2})(?: 00:00:00)?$/.exec(units.trim());
  if (!m) throw new Error(`time: unsupported units "${units}"`);
  const epoch = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return Array.from(values, (d) => {
    const t = new Date(epoch + d * 86_400_000);
    return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1 };
  });
}

/** "1880s" … ; the last decade gets "(to YYYY)" unless the data run through its December of year 9. */
export function decadeLabels(startYears: number[], lastYear: number, lastMonth: number): string[] {
  return startYears.map((y, i) => {
    const partial = i === startYears.length - 1 && !(lastYear === y + 9 && lastMonth === 12);
    return partial ? `${y}s (to ${lastYear})` : `${y}s`;
  });
}
