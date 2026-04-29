/**
 * ITM/OTM for vanilla calls/puts (same underlying, no divs, European).
 * `atmBandSteps`: treat |S−K| ≤ (this fraction) × `strikeStep` as at-the-money
 * (visual band, not a separate pricing model).
 */
export type MoneynessLabel = "itm" | "otm" | "atm";

const DEFAULT_ATM_FR = 0.5;

function nearMoney(
  S: number,
  K: number,
  strikeStep: number,
  atmFr: number
): boolean {
  return Math.abs(S - K) <= strikeStep * atmFr;
}

/** Call: ITM if S > K, OTM if S < K, ATM in band. */
export function moneynessCall(
  S: number,
  K: number,
  strikeStep: number,
  atmFr: number = DEFAULT_ATM_FR
): MoneynessLabel {
  if (nearMoney(S, K, strikeStep, atmFr)) return "atm";
  if (S > K) return "itm";
  return "otm";
}

/** Put: ITM if K > S, OTM if K < S, ATM in band. */
export function moneynessPut(
  S: number,
  K: number,
  strikeStep: number,
  atmFr: number = DEFAULT_ATM_FR
): MoneynessLabel {
  if (nearMoney(S, K, strikeStep, atmFr)) return "atm";
  if (K > S) return "itm";
  return "otm";
}

/** Table cell background + left accent for call/put option columns. */
export function moneynessCellClass(
  side: "call" | "put",
  m: MoneynessLabel
): string {
  if (m === "atm")
    return "bg-amber-100/55 dark:bg-amber-950/30 border-l-2 border-amber-500/45";
  if (side === "call") {
    if (m === "itm")
      return "bg-emerald-100/65 dark:bg-emerald-950/40 border-l-2 border-emerald-500/50";
    return "bg-zinc-100/45 dark:bg-zinc-900/35 border-l-2 border-zinc-300/40 dark:border-zinc-600/50";
  }
  if (m === "itm")
    return "bg-rose-100/65 dark:bg-rose-950/40 border-l-2 border-rose-500/50";
  return "bg-zinc-100/45 dark:bg-zinc-900/35 border-l-2 border-zinc-300/40 dark:border-zinc-600/50";
}
