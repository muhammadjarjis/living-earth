import { describe, expect, test } from "vitest";
import { FIRE_CAP_NOTE, firesCapped, formatCounter, formatFireCount, formatLayerCounter, timeAgo } from "../lib/format";

describe("formatCounter", () => {
  test("en-US grouping and plurals", () => {
    expect(formatCounter(1204, 37)).toBe("1,204 fires · 37 quakes in the last 24h");
  });

  test("singular", () => {
    expect(formatCounter(1, 1)).toBe("1 fire · 1 quake in the last 24h");
  });

  test("zero", () => {
    expect(formatCounter(0, 0)).toBe("0 fires · 0 quakes in the last 24h");
  });
});

describe("fire cap (MAX_FIRES = 4000 by fire power)", () => {
  test("below the cap: exactly as v1", () => {
    expect(formatCounter(3999, 37)).toBe("3,999 fires · 37 quakes in the last 24h");
    expect(formatLayerCounter(3999, "fire")).toBe("3,999 fires in the last 24h");
    expect(formatFireCount(3999)).toBe("3,999");
    expect(firesCapped(3999)).toBe(false);
  });

  test("at or above the cap: 4,000+", () => {
    expect(formatCounter(4000, 37)).toBe("4,000+ fires · 37 quakes in the last 24h");
    expect(formatCounter(4001, 1)).toBe("4,000+ fires · 1 quake in the last 24h");
    expect(formatLayerCounter(4000, "fire")).toBe("4,000+ fires in the last 24h");
    expect(formatLayerCounter(4001, "fire")).toBe("4,000+ fires in the last 24h");
    expect(formatFireCount(4000)).toBe("4,000+");
    expect(firesCapped(4000)).toBe(true);
  });

  test("the note names the cap", () => {
    expect(FIRE_CAP_NOTE).toBe("top 4,000 by fire power");
  });
});

describe("timeAgo", () => {
  const now = Date.UTC(2026, 11, 5, 12, 0, 0);
  const ago = (ms: number) => new Date(now - ms).toISOString();
  const S = 1000;
  const MIN = 60 * S;

  test("under a minute → just now", () => {
    expect(timeAgo(ago(0), now)).toBe("just now");
    expect(timeAgo(ago(59 * S), now)).toBe("just now");
  });

  test("minutes", () => {
    expect(timeAgo(ago(60 * S), now)).toBe("1 min ago");
    expect(timeAgo(ago(5 * MIN), now)).toBe("5 min ago");
    expect(timeAgo(ago(59 * MIN + 59 * S), now)).toBe("59 min ago");
  });

  test("hours (floored)", () => {
    expect(timeAgo(ago(60 * MIN), now)).toBe("1 h ago");
    expect(timeAgo(ago(119 * MIN), now)).toBe("1 h ago");
    expect(timeAgo(ago(120 * MIN), now)).toBe("2 h ago");
  });

  test("invalid date or a timestamp in the future → just now, never NaN", () => {
    expect(timeAgo("not a date", now)).toBe("just now");
    expect(timeAgo("", now)).toBe("just now");
    expect(timeAgo(ago(-5 * MIN), now)).toBe("just now");
    expect(timeAgo(ago(5 * MIN), NaN)).toBe("just now");
  });
});

describe("formatLayerCounter", () => {
  test("one layer only, same wording as formatCounter", () => {
    expect(formatLayerCounter(37, "quake")).toBe("37 quakes in the last 24h");
    expect(formatLayerCounter(1, "fire")).toBe("1 fire in the last 24h");
    expect(formatLayerCounter(1204, "fire")).toBe("1,204 fires in the last 24h");
  });
});
