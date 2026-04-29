import { describe, expect, it } from "vitest";
import { historicalVolFromDailyCloses, takeLookback } from "./vol";

describe("vol", () => {
  it("returns null for tiny series", () => {
    expect(historicalVolFromDailyCloses([1], 365)).toBeNull();
  });

  it("is positive on a synthetic jagged path", () => {
    const p: number[] = [100, 99, 101, 100.5, 99.2, 102, 100];
    const v = historicalVolFromDailyCloses(p, 365);
    expect(v).not.toBeNull();
    expect(v! > 0.01).toBe(true);
  });

  it("takeLookback slices last n", () => {
    const a = [1, 2, 3, 4, 5, 6];
    expect(takeLookback(a, 3)).toEqual([4, 5, 6]);
  });
});
