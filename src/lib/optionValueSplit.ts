/**
 * For European-style exercise-style intuition (immediate exercise value / intrinsic;
 * rest is time value = extrinsic). Same intrinsic as American for vanilla calls/puts.
 */
export function intrinsicCallUsd(S: number, K: number): number {
  return Math.max(0, S - K);
}

export function intrinsicPutUsd(S: number, K: number): number {
  return Math.max(0, K - S);
}

/** By definition, extrinsic = model price − intrinsic (clamped to ≥ 0 for FP noise). */
export function extrinsicFromPremium(
  modelPremiumUsd: number,
  intrinsicUsd: number
): number {
  return Math.max(0, modelPremiumUsd - intrinsicUsd);
}
