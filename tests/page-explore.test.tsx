import { cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, test, vi } from "vitest";

// No WebGL in jsdom: static mode, so Explore renders without a canvas.
vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => "static" }));

import Home from "../app/page";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("Explore sits between the hero and the credits, inside the live data provider", async () => {
  vi.stubGlobal("fetch", () =>
    Promise.resolve(Response.json({ items: [], fetchedAt: new Date().toISOString(), source: "TEST" })),
  );
  render(<Home />);
  // jsdom has no IntersectionObserver, so LazyMount mounts at once; Explore is a lazy chunk.
  const explore = await screen.findByRole("region", { name: "Explore the last 24 hours" });
  const hero = screen.getByRole("heading", { level: 1 });
  const credits = document.getElementById("credits")!;
  expect(hero.compareDocumentPosition(explore) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(explore.compareDocumentPosition(credits) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

test("server HTML holds Explore's room but not its content", () => {
  const html = renderToString(<Home />);
  expect(html).toContain("min-height:var(--explore-min-h)");
  expect(html).not.toContain("Explore the last 24 hours");
});
