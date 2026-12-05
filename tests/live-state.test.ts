import { describe, expect, test } from "vitest";
import { isFresh, liveIndicator, nextLiveState, type LiveState } from "../lib/live-state";
import type { LiveResponse } from "../lib/types";

const body = (n: number): LiveResponse<number> => ({
  items: Array.from({ length: n }, (_, i) => i),
  fetchedAt: "2026-12-05T10:00:00.000Z",
  source: "TEST",
});
const loading: LiveState<number> = { data: null, status: "loading" };

describe("nextLiveState", () => {
  test("loading + ok → ok with the body", () => {
    expect(nextLiveState(loading, { ok: true, body: body(2) })).toEqual({ data: body(2), status: "ok" });
  });

  test("ok + failure → stale, keeping the previous data", () => {
    const ok: LiveState<number> = { data: body(3), status: "ok" };
    expect(nextLiveState(ok, { ok: false })).toEqual({ data: body(3), status: "stale" });
  });

  test("loading + failure → unavailable with no data", () => {
    expect(nextLiveState(loading, { ok: false })).toEqual({ data: null, status: "unavailable" });
  });

  test("stale + failure stays stale; stale + ok recovers", () => {
    const stale: LiveState<number> = { data: body(3), status: "stale" };
    expect(nextLiveState(stale, { ok: false })).toEqual(stale);
    expect(nextLiveState(stale, { ok: true, body: body(1) })).toEqual({ data: body(1), status: "ok" });
  });

  test("unavailable + ok recovers", () => {
    const unavailable: LiveState<number> = { data: null, status: "unavailable" };
    expect(nextLiveState(unavailable, { ok: true, body: body(1) })).toEqual({ data: body(1), status: "ok" });
  });
});

describe("liveIndicator (DESIGN.md §8, with an honest partial state)", () => {
  const NOW = Date.UTC(2026, 11, 5, 12, 0);
  const at = (minAgo: number) => new Date(NOW - minAgo * 60_000).toISOString();
  const ok = (minAgo: number): LiveState<number> => ({
    data: { items: [1], fetchedAt: at(minAgo), source: "T" },
    status: "ok",
  });
  const stale = (minAgo: number): LiveState<number> => ({ ...ok(minAgo), status: "stale" });
  const unavailable: LiveState<number> = { data: null, status: "unavailable" };

  test("both ok and ≤ 30 min old → LIVE", () => {
    expect(liveIndicator(ok(5), ok(30), NOW)).toEqual({ live: true, text: "LIVE" });
  });

  test("status ok but data older than 30 min (server served an old cache) → DELAYED", () => {
    expect(liveIndicator(ok(31), ok(45), NOW)).toEqual({ live: false, text: "DELAYED" });
    // Only the fresh layer counts as live.
    expect(liveIndicator(ok(5), ok(31), NOW)).toEqual({ live: true, text: "LIVE · quakes only" });
  });

  test("one layer fresh, the other failed → LIVE, naming the layer that is live", () => {
    expect(liveIndicator(ok(5), unavailable, NOW)).toEqual({ live: true, text: "LIVE · quakes only" });
    expect(liveIndicator(stale(90), ok(2), NOW)).toEqual({ live: true, text: "LIVE · fires only" });
  });

  test("nothing fresh → DELAYED", () => {
    expect(liveIndicator(stale(120), unavailable, NOW)).toEqual({ live: false, text: "DELAYED" });
    expect(liveIndicator(unavailable, unavailable, NOW)).toEqual({ live: false, text: "DELAYED" });
  });

  test("still loading → LOADING, never LIVE", () => {
    expect(liveIndicator(loading, ok(1), NOW)).toEqual({ live: false, text: "LOADING" });
  });

  test("isFresh needs ok status and an age ≤ 30 min", () => {
    expect(isFresh(ok(30), NOW)).toBe(true);
    expect(isFresh(ok(31), NOW)).toBe(false);
    expect(isFresh(stale(1), NOW)).toBe(false);
    expect(isFresh(loading, NOW)).toBe(false);
  });
});
