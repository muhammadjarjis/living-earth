import { describe, expect, test } from "vitest";
import { nextLiveState, type LiveState } from "../lib/live-state";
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
