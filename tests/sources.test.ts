// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import { fetchToRaw } from "../scripts/lib/fetch-file.ts";
import { recordSource } from "../scripts/lib/sources.ts";
import type { SourceMeta } from "../lib/history/types.ts";

const meta = (over: Partial<SourceMeta> = {}): SourceMeta => ({
  name: "NOAA GML",
  dataset: "Mauna Loa CO2 monthly mean",
  url: "https://example.org/co2.csv",
  version: "2026-12",
  doi: null,
  licence: "Public domain",
  citation: "Example citation.",
  fetchedAt: "2026-12-06",
  ...over,
});

const tmpFile = () => join(mkdtempSync(join(tmpdir(), "sources-")), "sources.json");

afterEach(() => vi.unstubAllGlobals());

describe("recordSource", () => {
  test("writes sorted keys, 2-space JSON and a trailing newline", () => {
    const file = tmpFile();
    writeFileSync(file, "{}\n");
    recordSource("noaa-co2", meta(), file);
    const text = readFileSync(file, "utf8");
    expect(text.endsWith("}\n")).toBe(true);
    expect(text).toBe(`${JSON.stringify({ "noaa-co2": meta() }, null, 2)}\n`);
  });

  test("merges a second key without losing the first; keys sorted", () => {
    const file = tmpFile();
    recordSource("nsidc-sea-ice", meta({ name: "NSIDC" }), file); // file does not exist yet
    recordSource("gistemp", meta({ name: "GISTEMP" }), file);
    const json = JSON.parse(readFileSync(file, "utf8"));
    expect(Object.keys(json)).toEqual(["gistemp", "nsidc-sea-ice"]);
    expect(json["nsidc-sea-ice"].name).toBe("NSIDC");
  });

  test("replaces an existing key (a refresh)", () => {
    const file = tmpFile();
    recordSource("gistemp", meta({ version: "v4 2026-11" }), file);
    recordSource("gistemp", meta({ version: "v4 2026-12" }), file);
    expect(JSON.parse(readFileSync(file, "utf8")).gistemp.version).toBe("v4 2026-12");
  });

  test("rejects a bad fetchedAt, an empty version and an empty citation", () => {
    const file = tmpFile();
    expect(() => recordSource("gistemp", meta({ fetchedAt: "6 Dec 2026" }), file)).toThrow(/fetchedAt/);
    expect(() => recordSource("gistemp", meta({ fetchedAt: "2026-12-06T10:00" }), file)).toThrow(/fetchedAt/);
    expect(() => recordSource("gistemp", meta({ version: " " }), file)).toThrow(/version/);
    expect(() => recordSource("gistemp", meta({ citation: "" }), file)).toThrow(/citation/);
  });
});

describe("fetchToRaw", () => {
  test("saves the body under the raw dir and returns its path", async () => {
    vi.stubGlobal("fetch", async () => new Response("a,b\n1,2\n"));
    const dir = mkdtempSync(join(tmpdir(), "raw-"));
    const path = await fetchToRaw("https://example.org/x.csv", "x.csv", dir);
    expect(path).toBe(join(dir, "x.csv"));
    expect(readFileSync(path, "utf8")).toBe("a,b\n1,2\n");
  });

  test("throws on a non-200 answer and on a name that leaves the raw dir", async () => {
    vi.stubGlobal("fetch", async () => new Response("nope", { status: 404 }));
    const dir = mkdtempSync(join(tmpdir(), "raw-"));
    await expect(fetchToRaw("https://example.org/x.csv", "x.csv", dir)).rejects.toThrow(/404/);
    await expect(fetchToRaw("https://example.org/x.csv", "../x.csv", dir)).rejects.toThrow(/name/);
  });
});
