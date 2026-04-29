import { historicalVolFromDailyCloses, takeLookback } from "./pricing/vol";

export const COIN_STARKNET = "starknet" as const;
export const COIN_BTC = "bitcoin" as const;

const PUBLIC_BASE = "https://api.coingecko.com/api/v3";
const PRO_BASE = "https://pro-api.coingecko.com/api/v3";

function baseUrl() {
  return process.env.COINGECKO_API_KEY ? PRO_BASE : PUBLIC_BASE;
}

function headersInit(): Record<string, string> {
  const h: Record<string, string> = { Accept: "application/json" };
  const k = process.env.COINGECKO_API_KEY;
  if (k) h["x-cg-pro-api-key"] = k;
  return h;
}

export type SimplePrices = Record<string, { usd?: number } | undefined>;

/**
 * Last USD prices: starknet, bitcoin.
 */
export async function fetchSimplePricesUsd() {
  const p = new URL(`${baseUrl()}/simple/price`);
  p.searchParams.set("ids", `${COIN_STARKNET},${COIN_BTC}`);
  p.searchParams.set("vs_currencies", "usd");
  const r = await fetch(p, { next: { revalidate: 30 }, headers: headersInit() });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(`CoinGecko simple/price: ${r.status} ${t.slice(0, 200)}`);
  }
  return (await r.json()) as SimplePrices;
}

export type MarketChart = {
  prices: [number, number][];
};

/**
 * `days` is history window (CoinGecko caps vary). Daily interval for σ.
 */
export async function fetchMarketChartUsd(
  coinId: string,
  days: number
): Promise<MarketChart> {
  const d = Math.max(1, Math.min(Math.ceil(days), 3650));
  const p = new URL(
    `${baseUrl()}/coins/${encodeURIComponent(coinId)}/market_chart`
  );
  p.searchParams.set("vs_currency", "usd");
  p.searchParams.set("days", String(d));
  p.searchParams.set("interval", "daily");
  const r = await fetch(p, { next: { revalidate: 120 }, headers: headersInit() });
  if (!r.ok) {
    const t = await r.text();
    throw new Error(
      `CoinGecko market_chart ${coinId}: ${r.status} ${t.slice(0, 200)}`
    );
  }
  return (await r.json()) as MarketChart;
}

/**
 * Closes in chronological order (oldest → newest), last `lookback` daily points.
 */
export function closeSeriesFromChart(
  chart: MarketChart,
  lookbackPoints: number
): number[] {
  const series = chart.prices
    .map(([t, y]) => ({ t, y: Number(y) }))
    .filter((x) => Number.isFinite(x.t) && Number.isFinite(x.y) && x.y > 0)
    .sort((a, b) => a.t - b.t);
  const closes = series.map((r) => r.y);
  return takeLookback(closes, lookbackPoints);
}

export function annualizedVolFromStarknetChart(
  chart: MarketChart,
  lookbackCalendarDays: number
): number | null {
  const n = Math.max(2, Math.min(lookbackCalendarDays, chart.prices.length + 1));
  const slice = closeSeriesFromChart(chart, n);
  // Daily closes → annualize with 365
  return historicalVolFromDailyCloses(slice, 365);
}
