import { NextResponse } from "next/server";
import {
  annualizedVolFromStarknetChart,
  COIN_BTC,
  COIN_STARKNET,
  fetchMarketChartUsd,
  fetchSimplePricesUsd,
} from "@/lib/coingecko";
import {
  buildOptionRows,
  buildStrikes,
  DEFAULT_SIGMA_FALLBACK,
  DAY_COUNT,
  RISK_FREE_ANNUAL,
  roundToStrikeStep,
  STRIKE_STEP_USD,
} from "@/lib/optionChain";

function num(
  v: string | null,
  def: number,
  min: number,
  max: number
): number {
  if (v == null || v === "") return def;
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

/**
 * Query: expiryDays, volLookbackDays, strikeCount, sigma (optional override)
 * `strikeCount` = N: ±N steps of `STRIKE_STEP_USD` (0.002) from spot (rounded
 * to grid) → up to 2N+1 strikes. See `buildStrikes` in optionChain.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const expiryDays = num(searchParams.get("expiryDays"), 30, 1, 3650);
  const volLookbackDays = num(searchParams.get("volLookbackDays"), 30, 2, 900);
  // Radius in strike steps (each side of rounded spot). Max 25 → ≤51 rows.
  const strikeRadius = Math.floor(
    num(searchParams.get("strikeCount"), 7, 1, 25)
  );
  const sigmaQ = searchParams.get("sigma");
  const manualSigma =
    sigmaQ != null && sigmaQ !== "" ? Number(sigmaQ) : Number.NaN;
  const hasManual = Number.isFinite(manualSigma) && manualSigma > 0;

  try {
    const chartDays = Math.max(volLookbackDays, 2);
    const [prices, chart] = await Promise.all([
      fetchSimplePricesUsd(),
      fetchMarketChartUsd(COIN_STARKNET, chartDays),
    ]);

    const s = prices[COIN_STARKNET]?.usd;
    const btc = prices[COIN_BTC]?.usd;
    if (s == null || !Number.isFinite(s) || s <= 0) {
      return NextResponse.json(
        { error: "Missing STRK/USD from CoinGecko" },
        { status: 502 }
      );
    }
    if (btc == null || !Number.isFinite(btc) || btc <= 0) {
      return NextResponse.json(
        { error: "Missing BTC/USD from CoinGecko" },
        { status: 502 }
      );
    }

    const historicalVol = annualizedVolFromStarknetChart(
      chart,
      volLookbackDays
    );
    const effectiveSigma = hasManual
      ? (manualSigma as number)
      : (historicalVol != null && historicalVol > 0
        ? historicalVol
        : DEFAULT_SIGMA_FALLBACK);
    const usedFallback =
      !hasManual && (historicalVol == null || historicalVol <= 0);

    const strikes = buildStrikes(s, strikeRadius);
    const rows = buildOptionRows(s, strikes, expiryDays, effectiveSigma);

    return NextResponse.json({
      asOf: new Date().toISOString(),
      model: {
        name: "European Black–Scholes",
        riskFree: RISK_FREE_ANNUAL,
        dayCountConvention: `${DAY_COUNT} days/year (calendar)`,
        premiumUnit:
          "Per 1 STRK notional; not actual listed market quotes.",
      },
      market: {
        strkUsd: s,
        btcUsd: btc,
        historicalVolAnnual: historicalVol,
        effectiveVolAnnual: effectiveSigma,
        usedManualVol: hasManual,
        usedFallbackConstantVol: usedFallback,
      },
      params: {
        expiryDays,
        volLookbackDays,
        /** Steps ± from spot (each side); 2 * radius + 1 strikes if none skipped. */
        strikeCount: strikeRadius,
        strikeTotal: strikes.length,
        strikeStepUsd: STRIKE_STEP_USD,
        strikeCenterUsd: roundToStrikeStep(s, STRIKE_STEP_USD),
      },
      chain: rows,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
