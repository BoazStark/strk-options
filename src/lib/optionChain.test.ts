import { describe, expect, it } from "vitest";
import { buildStrikes, STRIKE_STEP_USD, usdToDenom, type Denom } from "./optionChain";

describe("optionChain", () => {
  it("buildStrikes: 0.002 spacing, radius N has up to 2N+1 strikes", () => {
    const s = 1.555; // near 1.556
    const ks = buildStrikes(s, 2);
    expect(ks.length).toBe(5);
    for (let i = 1; i < ks.length; i++) {
      expect(ks[i] - ks[i - 1]).toBeCloseTo(STRIKE_STEP_USD, 10);
    }
  });

  it("buildStrikes: radius 0 is single center strike (on grid)", () => {
    const spot = 0.1;
    const ks = buildStrikes(spot, 0);
    expect(ks).toEqual([0.1]);
  });

  it("usdToDenom: STRK and BTC are USD divided by ref price", () => {
    const usd = 0.1;
    expect(usdToDenom(usd, "strk" as Denom, 0.2, 90_000)).toBe(0.5);
    expect(usdToDenom(usd, "btc" as Denom, 0.2, 90_000)).toBeCloseTo(
      usd / 90_000,
      10
    );
  });
});
