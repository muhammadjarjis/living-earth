/** Server-side data cache for both live routes (unstable_cache, stale-while-revalidate). */
export const DATA_REVALIDATE_S = 600;
/** How long Vercel's CDN may keep a 200 response. */
export const CDN_MAX_AGE_S = 300;

/**
 * 200 responses: the CDN keeps them 5 min, browsers always revalidate. No stale-while-revalidate,
 * so the CDN never adds unbounded age on top of the data cache.
 */
export const CACHE_OK = `public, max-age=0, s-maxage=${CDN_MAX_AGE_S}`;
/** Errors and the missing-key 503: never cached. */
export const NO_STORE = "no-store";
/** 502 fires_unavailable: a short negative cache, so an outage does not refetch on every request. */
export const FIRES_FAILURE_CACHE = "public, max-age=0, s-maxage=60";

/**
 * Oldest data a visitor can get while traffic is steady: the data cache serves an entry up to
 * 10 min old plus the gap until the request that triggers its refresh, and the CDN adds up to
 * s-maxage. After a long idle period the first answer can be older; it then carries its real
 * `fetchedAt`, so the hero shows DELAYED with the true age instead of LIVE.
 */
export function worstCaseAgeMs(requestGapMs: number): number {
  return (DATA_REVALIDATE_S + CDN_MAX_AGE_S) * 1000 + requestGapMs;
}
