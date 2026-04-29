import { describe, expect, it } from "vitest";
import {
  blackScholesCall,
  blackScholesPut,
  deltaCall,
  deltaPut,
  yearFractionFromCalendarDays,
  vega,
  vegaPerOnePercentVol,
} from "./blackScholes";

describe("blackScholes", () => {
  it("matches reference call price (Hull example scale)", () => {
    // Common sanity check: S=42, K=40, T=0.5, r=0.1, v=0.2 → C ≈ 4.76
    const c = blackScholesCall(42, 40, 0.5, 0.1, 0.2);
    expect(c).toBeCloseTo(4.76, 1);
  });

  it("satisfies put–call parity", () => {
    const S = 100;
    const K = 100;
    const T = 1;
    const r = 0.04;
    const v = 0.25;
    const C = blackScholesCall(S, K, T, r, v);
    const P = blackScholesPut(S, K, T, r, v);
    const lhs = C - P;
    const rhs = S - K * Math.exp(-r * T);
    expect(lhs).toBeCloseTo(rhs, 9);
  });

  it("delta: call − put = 1, ATM call ≳ 0.5", () => {
    const dc = deltaCall(100, 100, 0.5, 0, 0.2);
    const dp = deltaPut(100, 100, 0.5, 0, 0.2);
    expect(dc - dp).toBeCloseTo(1, 5);
    expect(dc).toBeCloseTo(0.528, 1);
  });

  it("vega is the same for call and put (same d1) — checked via same formula", () => {
    const S = 100;
    const K = 110;
    const T = 0.25;
    const r = 0.0;
    const v = 0.4;
    const g = vega(S, K, T, r, v);
    expect(g).toBeGreaterThan(0);
    // Per 1%: should be 100x smaller in magnitude order than raw vega if mis-scaled; spot check
    const g1 = vegaPerOnePercentVol(S, K, T, r, v);
    expect(g1).toBeCloseTo(g * 0.01, 9);
  });

  it("year fraction uses 365.25", () => {
    expect(yearFractionFromCalendarDays(365.25)).toBeCloseTo(1, 5);
  });
});
