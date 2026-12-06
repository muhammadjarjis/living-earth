/** A time window that is "active" for `ms` after trip(); reset() ends it early. */
export function createCooldown(ms: number) {
  let until = -Infinity;
  return {
    active: (now: number = Date.now()) => now < until,
    trip: (now: number = Date.now()) => {
      until = now + ms;
    },
    reset: () => {
      until = -Infinity;
    },
  };
}
