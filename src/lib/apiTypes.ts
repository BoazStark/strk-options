import type { ChainRow } from "./optionChain";

export type OptionsChainResponse = {
  asOf: string;
  model: {
    name: string;
    riskFree: number;
    dayCountConvention: string;
    premiumUnit: string;
  };
  market: {
    strkUsd: number;
    btcUsd: number;
    historicalVolAnnual: number | null;
    effectiveVolAnnual: number;
    usedManualVol: boolean;
    usedFallbackConstantVol: boolean;
  };
  params: {
    expiryDays: number;
    volLookbackDays: number;
    /** Steps away from center in each direction (±). */
    strikeCount: number;
    strikeTotal: number;
    strikeStepUsd: number;
    /** Spot rounded to the strike grid (chain is symmetric around this). */
    strikeCenterUsd: number;
  };
  chain: ChainRow[];
};
