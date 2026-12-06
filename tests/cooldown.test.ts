import { describe, expect, test } from "vitest";
import { createCooldown } from "../lib/data/cooldown";

describe("createCooldown", () => {
  test("active for exactly `ms` after trip, then off; reset clears it", () => {
    const c = createCooldown(60_000);
    expect(c.active(0)).toBe(false);
    c.trip(1_000);
    expect(c.active(1_000)).toBe(true);
    expect(c.active(60_999)).toBe(true);
    expect(c.active(61_000)).toBe(false);
    c.trip(100_000);
    c.reset();
    expect(c.active(100_001)).toBe(false);
  });
});
