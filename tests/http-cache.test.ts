import { describe, expect, test } from "vitest";
import { CACHE_OK, FIRES_FAILURE_CACHE, NO_STORE, worstCaseAgeMs } from "../lib/data/http";
import { LIVE_MAX_AGE_MS } from "../lib/live-state";

describe("CDN cache headers", () => {
  test("200: CDN keeps 5 min, browsers revalidate, no long stale-while-revalidate", () => {
    expect(CACHE_OK).toBe("public, max-age=0, s-maxage=300");
    expect(CACHE_OK).not.toContain("stale-while-revalidate");
  });

  test("errors: not stored, except the 60 s fires_unavailable negative cache", () => {
    expect(NO_STORE).toBe("no-store");
    expect(FIRES_FAILURE_CACHE).toBe("public, max-age=0, s-maxage=60");
  });

  test("worst-case data age with steady traffic stays under the 30-min LIVE limit", () => {
    // unstable_cache (stale-while-revalidate, 10 min) + CDN s-maxage, plus up to 5 min between requests.
    expect(worstCaseAgeMs(5 * 60_000)).toBe(20 * 60_000);
    expect(worstCaseAgeMs(5 * 60_000)).toBeLessThan(LIVE_MAX_AGE_MS);
  });
});
