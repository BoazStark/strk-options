import { describe, expect, it } from "vitest";
import type { OptionsChainResponse } from "./apiTypes";
import { optionsChainToCsv } from "./exportOptionsCsv";

const minimal: OptionsChainResponse = {
  asOf: "2026-01-01T00:00:00.000Z",
  model: {
    name: "t",
    riskFree: 0,
    dayCountConvention: "365.25",
    premiumUnit: "p",
  },
  market: {
    strkUsd: 0.1,
    btcUsd: 90000,
    historicalVolAnnual: 0.5,
    effectiveVolAnnual: 0.5,
    usedManualVol: false,
    usedFallbackConstantVol: false,
  },
  params: {
    expiryDays: 7,
    volLookbackDays: 30,
    strikeCount: 1,
    strikeTotal: 1,
    strikeStepUsd: 0.002,
    strikeCenterUsd: 0.1,
  },
  chain: [
    {
      strike: 0.1,
      call: {
        premiumUsd: 0.02,
        delta: 0.5,
        vegaPerOnePercentUsd: 0.001,
      },
      put: {
        premiumUsd: 0.01,
        delta: -0.3,
        vegaPerOnePercentUsd: 0.001,
      },
    },
  ],
};

describe("exportOptionsCsv", () => {
  it("contains header and one data line", () => {
    const csv = optionsChainToCsv(minimal);
    expect(csv).toContain("strike,");
    expect(csv).toContain("call_premium_position_usd");
    const lines = csv.split("\n").filter(Boolean);
    const dataLine = lines[lines.length - 1]!;
    expect(dataLine).toContain("0.1");
  });
});
