import type { OptionsChainResponse } from "./apiTypes";
import { moneynessCall, moneynessPut } from "./moneyness";
import {
  extrinsicFromPremium,
  intrinsicCallUsd,
  intrinsicPutUsd,
} from "./optionValueSplit";

function cell(v: string | number | null | undefined): string {
  if (v == null || (typeof v === "number" && !Number.isFinite(v))) return "";
  const s = String(v);
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function line(fields: (string | number)[]): string {
  return fields.map(cell).join(",");
}

export type OptionsChainCsvOptions = {
  /** STRK notional; 1 = per 1-STRK option, 100 = position over 100 STRK. */
  positionStrk?: number;
};

/**
 * UTF-8 CSV with one metadata section (key/value) then a header and chain rows.
 * Premium, intrinsic, extrinsic, delta, and vega are scaled by `positionStrk` (default 1).
 */
export function optionsChainToCsv(
  res: OptionsChainResponse,
  opts: OptionsChainCsvOptions = {}
): string {
  const m = res.market;
  const p = res.params;
  const S = m.strkUsd;
  const step = p.strikeStepUsd;
  const n = opts.positionStrk;
  const N = n == null || !Number.isFinite(n) || n <= 0 ? 1 : n;
  const out: string[] = [];

  out.push(line(["export", "as_of_utc", res.asOf]));
  out.push(
    line([
      "export",
      "strk_spot_usd",
      m.strkUsd,
      "btc_spot_usd",
      m.btcUsd,
      "sigma_effective_annual",
      m.effectiveVolAnnual,
      "sigma_historical_annual",
      m.historicalVolAnnual ?? "",
      "risk_free",
      res.model.riskFree,
    ])
  );
  out.push(
    line([
      "export",
      "expiry_days",
      p.expiryDays,
      "vol_lookback_days",
      p.volLookbackDays,
      "strike_step_usd",
      p.strikeStepUsd,
      "strike_center_usd",
      p.strikeCenterUsd,
      "strike_radius_steps",
      p.strikeCount,
      "strike_total",
      p.strikeTotal,
      "contract_strk_notional",
      N,
    ])
  );
  out.push("");

  const header = [
    "strike",
    "strk_spot_usd",
    "call_moneyness",
    "call_intrinsic_position_usd",
    "call_extrinsic_position_usd",
    "call_premium_position_usd",
    "call_delta_position",
    "put_moneyness",
    "put_intrinsic_position_usd",
    "put_extrinsic_position_usd",
    "put_premium_position_usd",
    "put_delta_position",
    "vega_1pct_vol_position_usd",
  ];
  out.push(line(header));

  for (const row of res.chain) {
    const K = row.strike;
    const ci = intrinsicCallUsd(S, K) * N;
    const cex = extrinsicFromPremium(row.call.premiumUsd, intrinsicCallUsd(S, K)) * N;
    const pi = intrinsicPutUsd(S, K) * N;
    const pex = extrinsicFromPremium(row.put.premiumUsd, intrinsicPutUsd(S, K)) * N;
    out.push(
      line([
        K,
        S,
        moneynessCall(S, K, step),
        ci,
        cex,
        row.call.premiumUsd * N,
        row.call.delta * N,
        moneynessPut(S, K, step),
        pi,
        pex,
        row.put.premiumUsd * N,
        row.put.delta * N,
        row.call.vegaPerOnePercentUsd * N,
      ])
    );
  }

  return out.join("\n");
}
