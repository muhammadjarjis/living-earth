import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CHAPTERS } from "../lib/story/chapters";
import type { RenderMode } from "../lib/types";

const mocks = vi.hoisted(() => ({
  mode: "full" as RenderMode | null,
  reduced: false,
  stage: null as null | { active: number; progress: { current: number }; reducedMotion: boolean },
  create: vi.fn(),
  kill: vi.fn(),
  registerPlugin: vi.fn(),
}));

vi.mock("../components/hero/useRenderMode", () => ({ useRenderMode: () => mocks.mode }));
// next/dynamic(() => import("…/StoryStage")) → a stub that records its props.
vi.mock("next/dynamic", () => ({
  default: () =>
    function StageStub(props: NonNullable<typeof mocks.stage>) {
      mocks.stage = props;
      return <div data-testid="story-stage" />;
    },
}));
vi.mock("gsap", () => ({ gsap: { registerPlugin: mocks.registerPlugin }, default: { registerPlugin: mocks.registerPlugin } }));
vi.mock("gsap/ScrollTrigger", () => ({ ScrollTrigger: { create: mocks.create } }));

import { StorySection } from "../components/story/StorySection";

beforeEach(() => {
  mocks.mode = "full";
  mocks.reduced = false;
  mocks.stage = null;
  mocks.create.mockReset().mockImplementation(() => ({ kill: mocks.kill }));
  mocks.kill.mockReset();
  vi.stubGlobal(
    "matchMedia",
    vi.fn((q: string) => ({
      matches: q.includes("reduce") ? mocks.reduced : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    })),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const flush = () => act(async () => {});

describe("StorySection", () => {
  test("section, heading and all four chapters' text are in the DOM before any scroll", () => {
    render(<StorySection />);
    const section = document.getElementById("story")!;
    expect(section.getAttribute("aria-labelledby")).toBe("story-title");
    expect(screen.getByRole("heading", { level: 2, name: "How we got here" })).toBeTruthy();
    for (const c of CHAPTERS) {
      expect(screen.getByRole("heading", { level: 3, name: c.title })).toBeTruthy();
      expect(screen.getByText(c.kicker)).toBeTruthy();
    }
    expect(document.querySelectorAll("#story article")).toHaveLength(4);
  });

  test("full mode: one ScrollTrigger per chapter, progress written to a ref (0..4)", async () => {
    render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    expect(mocks.registerPlugin).toHaveBeenCalled();
    expect(screen.getByTestId("story-stage")).toBeTruthy();
    const third = mocks.create.mock.calls[2][0] as { onUpdate: (s: { progress: number }) => void };
    act(() => third.onUpdate({ progress: 0.5 }));
    expect(mocks.stage!.progress.current).toBe(2.5);
    expect(mocks.stage!.active).toBe(2);
  });

  test("reduced motion: no ScrollTrigger, the stage is told to jump", async () => {
    mocks.reduced = true;
    render(<StorySection />);
    await flush();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.stage!.reducedMotion).toBe(true);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });

  test("static mode: no stage, no ScrollTrigger, all four chapters render", async () => {
    mocks.mode = "static";
    render(<StorySection />);
    await flush();
    expect(screen.queryByTestId("story-stage")).toBeNull();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });

  test("unmount kills every ScrollTrigger", async () => {
    const { unmount } = render(<StorySection />);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(4));
    unmount();
    expect(mocks.kill).toHaveBeenCalledTimes(4);
  });

  test("a GSAP load failure leaves the chapters readable and throws nothing", async () => {
    mocks.registerPlugin.mockImplementationOnce(() => {
      throw new Error("chunk load failed");
    });
    render(<StorySection />);
    await flush();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(4);
  });
});
