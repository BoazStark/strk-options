import {
  blackScholesCall,
  blackScholesPut,
  deltaCall,
  deltaPut,
  vegaPerOnePercentVol,
  yearFractionFromCalendarDays,
} from "./pricing/blackScholes";

export const RISK_FREE_ANNUAL = 0;
export const DEFAULT_SIGMA_FALLBACK = 0.5;
export const DAY_COUNT = 365.25;

export type Denom = "usd" | "strk" | "btc";

export const STRIKE_STEP_USD = 0.002 as const;

/** Map price to the fixed strike grid (e.g. 0.002). */
export function roundToStrikeStep(
  k: number,
  step: number = STRIKE_STEP_USD
): number {
  if (step <= 0) return k;
  const inv = 1 / step;
  return Math.round(k * inv) / inv;
}

/**
 * `radiusSteps` = N: strikes at spot rounded to the grid, plus N steps below
 * and N steps above: K = center + i·step for i ∈ [−N, N] (skips K &lt; `step`
 * if spot is very low; deduped, sorted).
 */
export function buildStrikes(
  spot: number,
  radiusSteps: number,
  step: number = STRIKE_STEP_USD
): number[] {
  const N = Math.max(0, Math.floor(radiusSteps));
  const s = step;
  const center = roundToStrikeStep(spot, s);
  const seen = new Set<number>();
  const raw: number[] = [];
  for (let i = -N; i <= N; i++) {
    const k = roundToStrikeStep(center + i * s, s);
    if (k < s) continue;
    if (seen.has(k)) continue;
    seen.add(k);
    raw.push(k);
  }
  if (raw.length === 0) {
    return [Math.max(s, center)];
  }
  return raw.sort((a, b) => a - b);
}

/** Notional: premium per 1 unit of spot (1 STRK) in `denom` units. */
export function usdToDenom(
  premiumUsd: number,
  denom: Denom,
  spotStrkUsd: number,
  btcUsd: number
): number {
  if (denom === "usd") return premiumUsd;
  if (denom === "strk")
    return spotStrkUsd > 0 ? premiumUsd / spotStrkUsd : premiumUsd;
  return btcUsd > 0 ? premiumUsd / btcUsd : premiumUsd;
}

export type ChainRow = {
  strike: number;
  call: {
    premiumUsd: number;
    delta: number;
    vegaPerOnePercentUsd: number;
  };
  put: {
    premiumUsd: number;
    delta: number;
    vegaPerOnePercentUsd: number;
  };
};

export function buildOptionRows(
  spot: number,
  strikes: number[],
  expiryCalendarDays: number,
  sigma: number
): ChainRow[] {
  const T = yearFractionFromCalendarDays(expiryCalendarDays);
  const r = RISK_FREE_ANNUAL;
  return strikes.map((K) => ({
    strike: K,
    call: {
      premiumUsd: blackScholesCall(spot, K, T, r, sigma),
      delta: deltaCall(spot, K, T, r, sigma),
      vegaPerOnePercentUsd: vegaPerOnePercentVol(spot, K, T, r, sigma),
    },
    put: {
      premiumUsd: blackScholesPut(spot, K, T, r, sigma),
      delta: deltaPut(spot, K, T, r, sigma),
      vegaPerOnePercentUsd: vegaPerOnePercentVol(spot, K, T, r, sigma),
    },
  }));
}
