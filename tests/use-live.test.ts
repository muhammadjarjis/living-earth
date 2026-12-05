import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useLive } from "../components/hero/useLive";

const INTERVAL = 600_000;
const good = (n: number) =>
  Response.json({ items: Array.from({ length: n }, (_, i) => i), fetchedAt: "2026-12-05T10:00:00.000Z", source: "TEST" });

/** Let pending fetch/json promises settle and React apply the state. */
const flush = () => act(() => vi.advanceTimersByTimeAsync(0));
const tick = () => act(() => vi.advanceTimersByTimeAsync(INTERVAL));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("useLive", () => {
  test("starts loading, then ok after the first fetch", async () => {
    const fetchMock = vi.fn().mockResolvedValue(good(2));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useLive<number>("/api/x"));
    expect(result.current).toEqual({ data: null, status: "loading" });

    await flush();

    expect(result.current.status).toBe("ok");
    expect(result.current.data?.items).toEqual([0, 1]);
    expect(fetchMock).toHaveBeenCalledWith("/api/x", expect.objectContaining({ signal: expect.any(AbortSignal) }));
  });

  test("a failed refresh on the next interval → stale with the old data", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(good(3)).mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useLive<number>("/api/x"));
    await flush();
    expect(result.current.status).toBe("ok");

    await tick();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.current.status).toBe("stale");
    expect(result.current.data?.items).toEqual([0, 1, 2]);
  });

  test("a failed first fetch → unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const { result } = renderHook(() => useLive<number>("/api/x"));
    await flush();

    expect(result.current).toEqual({ data: null, status: "unavailable" });
  });

  test.each([
    ["502 { error }", () => Response.json({ error: "fires_unavailable" }, { status: 502 })],
    ["503 { error }", () => Response.json({ error: "fires_unconfigured" }, { status: 503 })],
    ["200 without items", () => Response.json({ fetchedAt: "2026-12-05T10:00:00.000Z", source: "X" })],
    ["200 without fetchedAt", () => Response.json({ items: [], source: "X" })],
    ["200 with a non-JSON body", () => new Response("<html>oops</html>")],
  ])("%s counts as a failure", async (_name, make) => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(make())));

    const { result } = renderHook(() => useLive<number>("/api/x"));
    await flush();

    expect(result.current).toEqual({ data: null, status: "unavailable" });
  });

  test("unmount clears the interval and aborts the fetch in flight", async () => {
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn().mockImplementation((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise<Response>(() => {}); // never settles
    });
    vi.stubGlobal("fetch", fetchMock);
    const clearSpy = vi.spyOn(globalThis, "clearInterval");

    const { unmount } = renderHook(() => useLive<number>("/api/x"));
    await flush();
    unmount();

    expect(signal?.aborted).toBe(true);
    expect(clearSpy).toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(INTERVAL * 3));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  test("a late response from a cancelled effect never sets state", async () => {
    // StrictMode mounts, cleans up, and mounts again. The first effect's fetch ignores the
    // abort and resolves last, with different data: it must not overwrite the live result.
    let resolveFirst: (r: Response) => void = () => {};
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(() => new Promise<Response>((r) => (resolveFirst = r)))
      .mockImplementation(() => Promise.resolve(good(1)));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useLive<number>("/api/x"), { reactStrictMode: true });
    await flush();
    expect(result.current.data?.items).toEqual([0]);

    resolveFirst(good(5));
    await flush();

    expect(result.current.data?.items).toEqual([0]);
  });

  test("StrictMode double mount leaves a single interval", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(good(1)));
    vi.stubGlobal("fetch", fetchMock);

    const { result } = renderHook(() => useLive<number>("/api/x"), { reactStrictMode: true });
    await flush();
    expect(result.current.status).toBe("ok");
    const afterMount = fetchMock.mock.calls.length;
    expect(afterMount).toBe(2); // the effect really ran twice
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);

    await tick();
    expect(fetchMock.mock.calls.length - afterMount).toBe(1);

    await tick();
    expect(fetchMock.mock.calls.length - afterMount).toBe(2);
  });

  test("custom interval", async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(good(1)));
    vi.stubGlobal("fetch", fetchMock);

    renderHook(() => useLive<number>("/api/x", 1000));
    await flush();
    await act(() => vi.advanceTimersByTimeAsync(3000));

    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
