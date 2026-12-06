// @vitest-environment node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";
import { co2Header, parseCo2 } from "../scripts/history/parse-co2.ts";

// The real NOAA header (fetched 2026-12-06) and real data lines, plus ONE constructed line: June 1958
// set to -99.99 (missing). The current file has no -99.99 month, older versions did.
const text = readFileSync(join(process.cwd(), "tests/fixtures/history/co2_mm_mlo.txt"), "utf8");

describe("parseCo2", () => {
  const d = parseCo2(text);

  test("t, ppm and trend have equal length; the -99.99 month is dropped", () => {
    expect(d.t).toHaveLength(8);
    expect(d.ppm).toHaveLength(8);
    expect(d.trend).toHaveLength(8);
    expect(d.t).not.toContain(1958.4548);
    expect(d.ppm).not.toContain(-99.99);
  });

  test("NOAA-interpolated months (negative stdev) are kept", () => {
    expect(d.t).toContain(1975.9583);
    expect(d.ppm[d.t.indexOf(1975.9583)]).toBe(330.77);
    expect(d.trend[d.t.indexOf(1975.9583)]).toBe(331.74);
  });

  test("t is strictly increasing", () => {
    for (let i = 1; i < d.t.length; i++) expect(d.t[i]).toBeGreaterThan(d.t[i - 1]);
  });

  test("latest is the last data line", () => {
    expect(d.latest).toEqual({ t: 2026.7917, ppm: 426.69 });
  });

  test("siteChange: Dec 2022 to Jul 2023, with the header's own sentence about Maunakea", () => {
    expect(d.siteChange.from).toBe(2022.917);
    expect(d.siteChange.to).toBe(2023.5);
    expect(d.siteChange.note).toContain("Maunakea");
    expect(d.siteChange.note).toBe(
      "Due to the eruption of the Mauna Loa Volcano, measurements from Mauna Loa Observatory were suspended as of Nov. 29, 2022 and resumed in July 2023. Observations starting from December 2022 to July 4, 2023 are from a site at the Maunakea Observatories, approximately 21 miles north of the Mauna Loa Observatory.",
    );
  });

  test("no Maunakea note in the header → an error, never a written-in note", () => {
    const noNote = text.replace(/^# NOTE:[\s\S]*?Observatory\.\n/m, "");
    expect(() => parseCo2(noNote)).toThrow(/Maunakea/);
  });
});

describe("co2Header", () => {
  test("version and licence are the file's own words", () => {
    const h = co2Header(text);
    expect(h.version).toBe("File Creation: Thu Nov 19 14:14:34 2026");
    expect(h.licence).toBe(
      "These data are made freely available to the public and the scientific community in the belief that their wide dissemination will lead to greater understanding and new scientific insights.",
    );
  });
});
