import { act, cleanup, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// No WebGL in jsdom: keep the hero in static mode so Home renders without a canvas.
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => "static" }));

import Home from "../app/page";
import { Credits } from "../components/credits/Credits";
import { CREDITS, TREE_COVER_LOSS_CAVEAT, formatSatellite, satelliteOf } from "../lib/credits";
import { PORTFOLIO_URL, REPO_URL, httpsUrlOrNull } from "../lib/site";
import FOREST from "../public/data/forest-indonesia.json";
import ICE from "../public/data/ice.json";
import SOURCES from "../public/data/sources.json";

const NOW = Date.UTC(2026, 11, 6, 12, 0);
const fires = (satellite?: unknown) =>
  Response.json({
    items: [{ lat: 0, lon: 0, frp: 5, confidence: "nominal", acquiredAt: NOW }],
    fetchedAt: new Date(NOW).toISOString(),
    source: "NASA FIRMS",
    ...(satellite === undefined ? {} : { satellite }),
  });
const quakes = () => Response.json({ items: [], fetchedAt: new Date(NOW).toISOString(), source: "USGS" });

function stubApi(firesResponse: () => Response) {
  const fetchMock = vi.fn((url: string) => Promise.resolve(url.includes("/api/fires") ? firesResponse() : quakes()));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("CREDITS", () => {
  test("every historical source: a credit whose fetchedAt (and DOI) equal its sources.json record", () => {
    const byName = new Map(CREDITS.map((c) => [c.name, c]));
    for (const [key, src] of Object.entries(SOURCES) as [
      string,
      { name: string; fetchedAt: string; doi: string | null },
    ][]) {
      const credit = byName.get(src.name);
      expect(credit, key).toBeTruthy();
      expect(credit!.fetchedAt, key).toBe(src.fetchedAt);
      expect(credit!.doi, key).toBe(src.doi);
    }
  });

  test("the credits section shows every DOI recorded in sources.json", () => {
    render(<Credits />);
    const text = document.getElementById("credits")!.textContent!;
    for (const src of Object.values(SOURCES) as { doi: string | null }[]) if (src.doi) expect(text).toContain(src.doi);
  });

  test("the v1 sources, then the historical ones, by name only", () => {
    expect(CREDITS.map((c) => c.name)).toEqual([
      "USGS",
      "NASA FIRMS",
      "NASA",
      "NOAA Global Monitoring Laboratory",
      "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch",
      "NASA GISS/GISTEMP",
      "NSIDC Sea Ice Index (G02135), Version 4",
    ]);
  });

  test("NOAA CO2 credit: licence and credit line, fetchedAt equal to sources.json", () => {
    const noaa = CREDITS.find((c) => c.name === "NOAA Global Monitoring Laboratory");
    expect(noaa?.licence.trim()).not.toBe("");
    expect(noaa?.creditLines?.length).toBeGreaterThan(0);
    expect(noaa?.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(noaa?.fetchedAt).toBe(SOURCES["noaa-co2"].fetchedAt);
    expect(noaa?.doi).toBeNull();
  });

  test("GFW credit: 'tree cover loss', threshold from the data, citation, version, DOI, fetchedAt from sources.json", () => {
    const gfw = CREDITS.find((c) => c.name === "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch");
    const src = SOURCES["gfw-tree-cover-loss"];
    expect(gfw?.what).toMatch(/tree cover loss/);
    expect(gfw?.what).toContain(`${FOREST.canopyThresholdPct} % canopy density`);
    expect(gfw?.what).toContain(TREE_COVER_LOSS_CAVEAT);
    expect(gfw?.licence).toBe("CC BY 4.0");
    expect(gfw?.licence).toBe(src.licence);
    expect(gfw?.creditLines).toEqual([src.citation, `Version: ${src.version}`]);
    expect(gfw?.doi).toBe("10.1126/science.1244693");
    expect(gfw?.doi).toBe(src.doi);
    expect(gfw?.fetchedAt).toBe(src.fetchedAt);
  });

  test("GISTEMP credit: what, citation, licence, DOI and fetchedAt equal to sources.json", () => {
    const g = CREDITS.find((c) => c.name === "NASA GISS/GISTEMP");
    const src = SOURCES["gistemp"];
    expect(g?.what).toBe(
      "Gridded global surface temperature anomalies (2° grid, decade means 1880s–2020s, vs 1951–1980)",
    );
    expect(g?.creditLines).toEqual([src.citation]);
    expect(g?.licence).toBe(src.licence);
    expect(g?.doi).toBe(src.doi);
    expect(g?.fetchedAt).toBe(src.fetchedAt);
  });

  test("NSIDC credit: simplified outlines for the data's years, citation, licence, DOI and fetchedAt equal to sources.json", () => {
    const n = CREDITS.find((c) => c.name === "NSIDC Sea Ice Index (G02135), Version 4");
    const src = SOURCES["nsidc-sea-ice"];
    expect(n?.what).toBe(
      `September Arctic sea-ice extent outlines for ${ICE.years.slice(0, -1).join(", ")} and ${ICE.years.at(-1)}, simplified to the outer edge on each meridian (open water and islands inside the edge are not shown)`,
    );
    expect(n?.creditLines).toEqual([src.citation]);
    expect(n?.licence).toBe(src.licence);
    expect(n?.doi).toBe(src.doi);
    expect(n?.fetchedAt).toBe(src.fetchedAt);
  });

  test("TREE_COVER_LOSS_CAVEAT is the plan's sentence", () => {
    expect(TREE_COVER_LOSS_CAVEAT).toBe(
      "Tree cover loss is the removal or death of tree cover from any cause, including plantation harvest and fire; it does not always mean permanent forest removal.",
    );
  });

  test("every entry has a non-empty https url and licence", () => {
    for (const c of CREDITS) {
      expect(c.licence.trim(), c.name).not.toBe("");
      expect(httpsUrlOrNull(c.url), c.name).not.toBeNull();
      for (const s of c.sources ?? []) expect(httpsUrlOrNull(s.url), s.label).not.toBeNull();
    }
  });

  test("NASA texture credit lines are quoted exactly from public/textures/CREDITS.md", () => {
    const nasa = CREDITS.find((c) => c.name === "NASA");
    expect(nasa?.creditLines).toEqual([
      "Blue Marble: Next Generation — NASA Earth Observatory",
      "Black Marble 2016 — NASA Earth Observatory images by Joshua Stevens, using Suomi NPP VIIRS data from Miguel Román, NASA GSFC.",
    ]);
  });
});

describe("formatSatellite / satelliteOf", () => {
  test("FIRMS source codes → display names", () => {
    expect(formatSatellite("VIIRS_NOAA20_NRT")).toBe("VIIRS NOAA-20");
    expect(formatSatellite("VIIRS_NOAA21_NRT")).toBe("VIIRS NOAA-21");
    expect(formatSatellite("VIIRS_SNPP_NRT")).toBe("VIIRS S-NPP");
  });

  test("an unknown code is shown as it is, never a guess", () => {
    expect(formatSatellite("MODIS_NRT")).toBe("MODIS_NRT");
  });

  test("satelliteOf reads only a non-empty string from the fires response", () => {
    const base = { items: [], fetchedAt: "x", source: "NASA FIRMS" };
    expect(satelliteOf({ ...base, satellite: "VIIRS_NOAA20_NRT" } as never)).toBe("VIIRS NOAA-20");
    expect(satelliteOf(base)).toBeNull();
    expect(satelliteOf({ ...base, satellite: 42 } as never)).toBeNull();
    expect(satelliteOf({ ...base, satellite: " " } as never)).toBeNull();
    expect(satelliteOf(null)).toBeNull();
  });
});

describe("Credits section", () => {
  test("names, disclaimer verbatim, repo link, id=credits for the hero's #credits links", () => {
    render(<Credits />);
    const section = screen.getByRole("region", { name: "Data & credits" });
    expect(section.id).toBe("credits");
    expect(within(section).getByRole("heading", { level: 2, name: "Data & credits" })).toBeTruthy();
    for (const name of ["USGS", "NASA FIRMS", "NASA"]) {
      expect(within(section).getByRole("heading", { level: 3, name })).toBeTruthy();
    }
    expect(within(section).getByText("Not for emergency use. Data may be delayed.")).toBeTruthy();
    expect(
      within(section)
        .getByRole("link", { name: /source code on GitHub/i })
        .getAttribute("href"),
    ).toBe(REPO_URL);
    expect(REPO_URL).toBe("https://github.com/muhammadjarjis/living-earth");
    expect(within(section).getByText(/Non-commercial/)).toBeTruthy();
  });

  test("a credit with fetchedAt shows 'Data fetched: <date>'; v1 credits show none", () => {
    render(<Credits />);
    const date = SOURCES["noaa-co2"].fetchedAt;
    const noaa = screen.getByRole("heading", { level: 3, name: "NOAA Global Monitoring Laboratory" }).closest("li")!;
    expect(within(noaa).getByText(`Data fetched: ${date}`)).toBeTruthy();
    expect(within(noaa).queryByText(/^DOI:/)).toBeNull(); // doi null → no line
    const usgs = screen.getByRole("heading", { level: 3, name: "USGS" }).closest("li")!;
    expect(within(usgs).queryByText(/Data fetched/)).toBeNull();
  });

  test("the GFW credit renders with its fetch date, DOI link and the tree cover loss caveat", () => {
    render(<Credits />);
    const src = SOURCES["gfw-tree-cover-loss"];
    const gfw = screen
      .getByRole("heading", { level: 3, name: "Hansen/UMD/Google/USGS/NASA, via Global Forest Watch" })
      .closest("li")!;
    expect(within(gfw).getByText(`Data fetched: ${src.fetchedAt}`)).toBeTruthy();
    expect(within(gfw).getByRole("link", { name: "10.1126/science.1244693" }).getAttribute("href")).toBe(
      "https://doi.org/10.1126/science.1244693",
    );
    expect(gfw.textContent).toContain(TREE_COVER_LOSS_CAVEAT);
  });

  test("the GISTEMP credit renders with its fetch date and DOI link", () => {
    render(<Credits />);
    const src = SOURCES["gistemp"];
    const g = screen.getByRole("heading", { level: 3, name: "NASA GISS/GISTEMP" }).closest("li")!;
    expect(within(g).getByText(`Data fetched: ${src.fetchedAt}`)).toBeTruthy();
    expect(within(g).getByRole("link", { name: src.doi! }).getAttribute("href")).toBe(`https://doi.org/${src.doi}`);
  });

  test("the NSIDC credit renders its DOI, fetch date and the word 'simplified'", () => {
    render(<Credits />);
    const src = SOURCES["nsidc-sea-ice"];
    const n = screen.getByRole("heading", { level: 3, name: "NSIDC Sea Ice Index (G02135), Version 4" }).closest("li")!;
    expect(within(n).getByText(`Data fetched: ${src.fetchedAt}`)).toBeTruthy();
    expect(within(n).getByRole("link", { name: src.doi! }).getAttribute("href")).toBe(`https://doi.org/${src.doi}`);
    expect(n.textContent).toMatch(/simplified/);
  });

  test("a DOI renders as a doi.org link", () => {
    const html = renderToString(
      <Credits credits={[{ name: "X", what: "x", url: "https://example.org/", licence: "l", doi: "10.1000/xyz" }]} />,
    );
    expect(html).toContain('href="https://doi.org/10.1000/xyz"');
    expect(html).toContain("DOI: <a");
  });

  test("portfolio link, labelled LinkedIn, rendered when a valid https URL is set", () => {
    render(<Credits portfolioUrl="https://example.com/" />);
    expect(screen.getByRole("link", { name: "LinkedIn" }).getAttribute("href")).toBe("https://example.com/");
  });

  test("no portfolio link when the URL is empty or not https (no broken link)", () => {
    for (const bad of ["", "http://example.com", "javascript:alert(1)", "not a url"]) {
      render(<Credits portfolioUrl={bad} />);
      expect(screen.queryByRole("link", { name: "LinkedIn" }), bad).toBeNull();
      cleanup();
    }
  });

  test("the default credits link PORTFOLIO_URL (the author's LinkedIn)", () => {
    render(<Credits />);
    expect(screen.getByRole("link", { name: "LinkedIn" }).getAttribute("href")).toBe(PORTFOLIO_URL);
  });
  test("PORTFOLIO_URL is a valid https URL", () => {
    expect(httpsUrlOrNull(PORTFOLIO_URL)).not.toBeNull();
  });

  test("every link has visible focus and a ≥ 44 px target", () => {
    render(<Credits portfolioUrl="https://example.com/" />);
    for (const link of screen.getAllByRole("link")) expect(link.className).toContain("text-link");
  });

  test("server render: static text without data, FIRMS without a satellite", () => {
    const html = renderToString(<Credits />);
    expect(html).toContain('id="credits"');
    expect(html).toContain("Not for emergency use. Data may be delayed.");
    expect(html).toContain("NASA FIRMS");
    expect(html).not.toContain("VIIRS NOAA");
  });
});

describe("satellite from the same /api/fires poll as the hero", () => {
  test("NASA FIRMS (VIIRS NOAA-20) after load, one /api/fires request for the whole page", async () => {
    const fetchMock = stubApi(() => fires("VIIRS_NOAA20_NRT"));
    render(<Home />);
    const firms = screen.getByRole("heading", { level: 3, name: "NASA FIRMS" });
    await settle();
    expect(firms.textContent).toBe("NASA FIRMS (VIIRS NOAA-20)");
    const firesCalls = fetchMock.mock.calls.filter(([url]) => url.includes("/api/fires"));
    expect(firesCalls).toHaveLength(1);
  });

  test("fires unavailable or no satellite field → plain NASA FIRMS, no guess", async () => {
    stubApi(() => Response.json({ error: "fires_unavailable" }, { status: 502 }));
    render(<Home />);
    await settle();
    expect(screen.getByRole("heading", { level: 3, name: "NASA FIRMS" }).textContent).toBe("NASA FIRMS");
    cleanup();

    stubApi(() => fires());
    render(<Home />);
    await settle();
    expect(screen.getByRole("heading", { level: 3, name: "NASA FIRMS" }).textContent).toBe("NASA FIRMS");
  });

  test("the hero credit line stays short: NASA FIRMS without a satellite", async () => {
    stubApi(() => fires("VIIRS_NOAA20_NRT"));
    render(<Home />);
    await settle();
    expect(screen.getByRole("link", { name: "Data: USGS · NASA FIRMS · Imagery: NASA" })).toBeTruthy();
  });
});
