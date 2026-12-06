import { readFileSync } from "node:fs";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CHAPTERS } from "../lib/story/chapters";

// No WebGL in jsdom: static mode — Story renders text and charts, no canvas.
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => "static" }));

import Home from "../app/page";

const live = () => Response.json({ items: [], fetchedAt: new Date().toISOString(), source: "TEST" });
const file = (name: string) => readFileSync(`public/data/${name}`);

/** fetch: the live APIs answer; /data/* are served from public/data, or 404 when `history` is false. */
function stubFetch(history: boolean) {
  vi.stubGlobal("fetch", (url: string) => {
    if (!url.startsWith("/data/")) return Promise.resolve(live());
    if (!history) return Promise.resolve(new Response("not found", { status: 404 }));
    return Promise.resolve(new Response(file(url.slice("/data/".length))));
  });
}

beforeEach(() =>
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} })),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const story = () => document.getElementById("story")!;

// loadHistory caches successes for the page's life: the failure case runs first.
describe("Story on the page", () => {
  test("history files 404: every chapter says so; Explore and Credits still render", async () => {
    stubFetch(false);
    render(<Home />);
    await screen.findByRole("region", { name: "How we got here" });
    await vi.waitFor(() => expect(screen.getAllByText("This chapter's data could not be loaded.")).toHaveLength(4));
    expect(await screen.findByRole("region", { name: "Explore the last 24 hours" })).toBeTruthy();
    expect(document.getElementById("credits")).toBeTruthy();
  });

  test("landmarks in order: hero, story, explore, credits", async () => {
    stubFetch(true);
    render(<Home />);
    await screen.findByRole("region", { name: "Explore the last 24 hours" });
    await screen.findByRole("region", { name: "How we got here" });
    const ids = [...document.querySelectorAll("main section[id]")].map((s) => s.id);
    expect(ids.filter((id) => ["hero", "story", "explore", "credits"].includes(id))).toEqual([
      "hero",
      "story",
      "explore",
      "credits",
    ]);
  });

  test("static mode: four labelled chapters with their numbers as text, both charts, no canvas", async () => {
    stubFetch(true);
    render(<Home />);
    await screen.findByRole("region", { name: "How we got here" });
    await screen.findByRole("img", { name: /Carbon dioxide at Mauna Loa/ });
    await screen.findByRole("img", { name: /Tree cover loss in Indonesia/ });
    const articles = [...story().querySelectorAll("article")];
    expect(articles).toHaveLength(4);
    CHAPTERS.forEach((c, i) => {
      const a = articles[i];
      expect(a.getAttribute("aria-labelledby")).toBe(`story-${c.id}`);
      expect(within(a).getByRole("heading", { level: 3, name: c.title })).toBeTruthy();
      expect(a.textContent).not.toContain("{");
      expect(a.textContent).not.toContain("Loading the record");
    });
    expect(articles[0].textContent).toMatch(/[+−]\d\.\d °C/);
    expect(articles[1].textContent).toMatch(/\d\.\d\d million km²/);
    expect(articles[2].textContent).toMatch(/\d{3}\.\d ppm/);
    expect(articles[3].textContent).toMatch(/\d+\.\d Mha/);
    expect(story().querySelector("canvas")).toBeNull();
  });
});
