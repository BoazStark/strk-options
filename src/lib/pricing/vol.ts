/**
 * Annualize daily log-return std as σ_year ≈ stdev * sqrt(365) when returns are 1 per calendar day.
 */
export function historicalVolFromDailyCloses(
  prices: number[],
  annualization: number
): number | null {
  if (prices.length < 2) return null;
  const clean = prices.map((p) => (Number.isFinite(p) && p > 0 ? p : null));
  const rets: number[] = [];
  for (let i = 1; i < clean.length; i++) {
    const a = clean[i - 1];
    const b = clean[i];
    if (a == null || b == null) continue;
    rets.push(Math.log(b / a));
  }
  if (rets.length < 2) return null;
  const m = rets.reduce((s, v) => s + v, 0) / rets.length;
  const v =
    rets.reduce((s, v) => s + (v - m) * (v - m), 0) / (rets.length - 1);
  if (!Number.isFinite(v) || v < 0) return null;
  return Math.sqrt(v) * Math.sqrt(annualization);
}

/** Take the last `lookbackDays` samples from a daily (or 1 per step) price series, oldest to newest. */
export function takeLookback(
  closePrices: number[],
  lookbackPoints: number
): number[] {
  if (lookbackPoints < 2) return closePrices;
  if (closePrices.length <= lookbackPoints) return closePrices;
  return closePrices.slice(-lookbackPoints);
}
