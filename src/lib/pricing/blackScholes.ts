import { jStat } from "jstat";

const EPS = 1e-12;

/**
 * Black–Scholes for a non-dividend underlying.
 * `sigma` and `T` are in consistent units: σ is annualized volatility, T in years, r is continuous comp.
 */
function d1d2(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
) {
  if (T <= 0) throw new Error("T must be > 0");
  if (sigma <= 0) throw new Error("sigma must be > 0");
  if (S <= 0 || K <= 0) throw new Error("S and K must be > 0");
  const srt = sigma * Math.sqrt(T);
  const d1 = (Math.log(S / K) + (r + 0.5 * sigma * sigma) * T) / srt;
  const d2 = d1 - srt;
  return { d1, d2 };
}

export function blackScholesCall(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
): number {
  const { d1, d2 } = d1d2(S, K, T, r, sigma);
  return S * jStat.normal.cdf(d1, 0, 1) - K * Math.exp(-r * T) * jStat.normal.cdf(d2, 0, 1);
}

export function blackScholesPut(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
): number {
  const { d1, d2 } = d1d2(S, K, T, r, sigma);
  return K * Math.exp(-r * T) * jStat.normal.cdf(-d2, 0, 1) - S * jStat.normal.cdf(-d1, 0, 1);
}

/** ∂C/∂S */
export function deltaCall(S: number, K: number, T: number, r: number, sigma: number): number {
  const { d1 } = d1d2(S, K, T, r, sigma);
  return jStat.normal.cdf(d1, 0, 1);
}

/** ∂P/∂S */
export function deltaPut(S: number, K: number, T: number, r: number, sigma: number): number {
  const { d1 } = d1d2(S, K, T, r, sigma);
  return jStat.normal.cdf(d1, 0, 1) - 1;
}

/**
 * ∂V/∂σ — same for European call and put. σ is a decimal (e.g. 0.8 = 80% per year).
 */
export function vega(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
): number {
  const { d1 } = d1d2(S, K, T, r, sigma);
  return S * jStat.normal.pdf(d1, 0, 1) * Math.sqrt(T);
}

/** Sensitivity to a 1.00 percentage point move in σ (e.g. 80% → 81% means add 0.01 to σ). */
export function vegaPerOnePercentVol(
  S: number,
  K: number,
  T: number,
  r: number,
  sigma: number
): number {
  // "1% vol" often means 0.80 → 0.81, i.e. Δσ = 0.01
  return vega(S, K, T, r, sigma) * 0.01;
}

/**
 * `daysToExpiry` calendar days, converted with 365.25 days/year.
 */
export function yearFractionFromCalendarDays(days: number): number {
  return Math.max(EPS, days / 365.25);
}
