const YEAR = "umd_tree_cover_loss__year";
const LOSS = "umd_tree_cover_loss__ha";

/**
 * Annual tree cover loss from a Global Forest Watch CSV download (gadm__tcl__iso_change, one country,
 * one canopy threshold): finds the year and loss columns by their header names, checks that years run
 * ascending without gaps and that each loss is a finite number >= 0. Errors name the 1-based CSV row.
 */
export function parseGfwLoss(csv: string): { years: number[]; lossHa: number[] } {
  const rows = csv.replace(/\r/g, "").trimEnd().split("\n");
  const header = rows[0].split(",").map((h) => h.trim().replace(/^"|"$/g, ""));
  const yi = header.indexOf(YEAR);
  const li = header.indexOf(LOSS);
  if (yi < 0 || li < 0) throw new Error(`GFW CSV: header must contain "${YEAR}" and "${LOSS}", got: ${rows[0]}`);

  const years: number[] = [];
  const lossHa: number[] = [];
  rows.slice(1).forEach((line, i) => {
    const row = i + 2;
    if (!line.trim()) return;
    const cells = line.split(",").map((c) => c.trim().replace(/^"|"$/g, ""));
    const year = cells[yi] ? Number(cells[yi]) : NaN;
    const loss = cells[li] ? Number(cells[li]) : NaN;
    if (!Number.isInteger(year)) throw new Error(`GFW CSV row ${row}: bad year "${cells[yi] ?? ""}"`);
    if (!Number.isFinite(loss) || loss < 0) throw new Error(`GFW CSV row ${row}: bad loss "${cells[li] ?? ""}"`);
    if (years.length && year !== years[years.length - 1] + 1)
      throw new Error(`GFW CSV row ${row}: year ${year} does not follow ${years[years.length - 1]}`);
    years.push(year);
    lossHa.push(loss);
  });
  if (!years.length) throw new Error("GFW CSV: no data rows");
  return { years, lossHa };
}
