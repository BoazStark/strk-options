import { describe, expect, it } from "vitest";
import { moneynessCall, moneynessPut } from "./moneyness";

describe("moneyness", () => {
  const step = 0.002;
  it("call: S > K => ITM", () => {
    expect(moneynessCall(0.1, 0.08, step)).toBe("itm");
  });
  it("call: S < K => OTM", () => {
    expect(moneynessCall(0.1, 0.12, step)).toBe("otm");
  });
  it("put: K > S => ITM", () => {
    expect(moneynessPut(0.1, 0.12, step)).toBe("itm");
  });
  it("put: K < S => OTM", () => {
    expect(moneynessPut(0.1, 0.08, step)).toBe("otm");
  });
});
