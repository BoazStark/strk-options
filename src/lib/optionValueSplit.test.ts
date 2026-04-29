import { describe, expect, it } from "vitest";
import {
  extrinsicFromPremium,
  intrinsicCallUsd,
  intrinsicPutUsd,
} from "./optionValueSplit";

describe("optionValueSplit", () => {
  it("call ITM: intrinsic S-K", () => {
    expect(intrinsicCallUsd(100, 90)).toBe(10);
    expect(intrinsicCallUsd(100, 100)).toBe(0);
    expect(intrinsicCallUsd(100, 110)).toBe(0);
  });

  it("put ITM: intrinsic K-S", () => {
    expect(intrinsicPutUsd(100, 110)).toBe(10);
    expect(intrinsicPutUsd(100, 100)).toBe(0);
  });

  it("extrinsic = premium - intrinsic", () => {
    expect(extrinsicFromPremium(5, 2)).toBe(3);
  });
});
