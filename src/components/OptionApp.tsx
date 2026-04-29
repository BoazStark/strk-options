"use client";

import { useEffect, useMemo, useState } from "react";
import type { OptionsChainResponse } from "@/lib/apiTypes";
import type { Denom } from "@/lib/optionChain";
import { usdToDenom } from "@/lib/optionChain";
import {
  moneynessCall,
  moneynessCellClass,
  moneynessPut,
} from "@/lib/moneyness";
import { optionsChainToCsv } from "@/lib/exportOptionsCsv";
import {
  extrinsicFromPremium,
  intrinsicCallUsd,
  intrinsicPutUsd,
} from "@/lib/optionValueSplit";

const EXPIRYS = [1, 7, 30, 90, 365] as const;
const LOOKS = [7, 14, 30, 90] as const;
const STRESS_CELLS = "px-2 py-1.5 text-right text-sm tabular-nums";
const EXPIRY_LABEL: Record<number, string> = {
  1: "1 day",
  7: "7 days",
  30: "30 days",
  90: "90 days",
  365: "1 year (365d)",
};

function fmt(n: number, denom: Denom): string {
  if (denom === "usd")
    return n.toLocaleString("en-US", { maximumFractionDigits: 6, minimumFractionDigits: 0 });
  if (denom === "strk")
    return n.toLocaleString("en-US", { maximumFractionDigits: 5, minimumFractionDigits: 0 });
  if (denom === "btc") {
    const f = Math.abs(n) >= 1e-4 || n === 0 ? 8 : 10;
    return n.toLocaleString("en-US", { maximumFractionDigits: f, minimumFractionDigits: 0 });
  }
  return String(n);
}

function fmtUsd(n: number): string {
  return n.toLocaleString("en-US", { maximumFractionDigits: 6, minimumFractionDigits: 0 });
}

function fmtGreek(n: number): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: 8, minimumFractionDigits: 0 });
}

function OptionPriceCell({
  premiumUsd,
  spot,
  strike,
  side,
  displayDenom,
  strkUsd,
  btcUsd,
  toneClass,
  moneynessClass,
  positionStrk,
}: {
  premiumUsd: number;
  spot: number;
  strike: number;
  side: "call" | "put";
  displayDenom: Denom;
  strkUsd: number;
  btcUsd: number;
  toneClass: string;
  moneynessClass: string;
  positionStrk: number;
}) {
  const n = positionStrk;
  const intr1 =
    side === "call"
      ? intrinsicCallUsd(spot, strike)
      : intrinsicPutUsd(spot, strike);
  const ex1 = extrinsicFromPremium(premiumUsd, intr1);
  const i = usdToDenom(intr1 * n, displayDenom, strkUsd, btcUsd);
  const e = usdToDenom(ex1 * n, displayDenom, strkUsd, btcUsd);
  const tot = usdToDenom(premiumUsd * n, displayDenom, strkUsd, btcUsd);
  return (
    <td className={STRESS_CELLS + " " + moneynessClass + " " + toneClass}>
      <div className="flex flex-col items-end leading-snug">
        <span className="text-[0.7rem] text-zinc-500 dark:text-zinc-400">
          intrinsic {fmt(i, displayDenom)}
        </span>
        <span className="text-[0.7rem] text-zinc-500 dark:text-zinc-400">
          + extrinsic {fmt(e, displayDenom)}
        </span>
        <span className={"mt-0.5 font-medium " + toneClass}>= {fmt(tot, displayDenom)}</span>
      </div>
    </td>
  );
}

function buildQuery(p: {
  expiryDays: number;
  volLookbackDays: number;
  strikeCount: number;
}) {
  const s = new URLSearchParams();
  s.set("expiryDays", String(p.expiryDays));
  s.set("volLookbackDays", String(p.volLookbackDays));
  s.set("strikeCount", String(p.strikeCount));
  return s.toString();
}

export function OptionApp() {
  const [denom, setDenom] = useState<Denom>("usd");
  const [expiryDays, setExpiryDays] = useState(30);
  const [volLookbackDays, setVolLookbackDays] = useState(30);
  const [strikeCount, setStrikeCount] = useState(7);
  /** STRK contract size (notional); scales premiums and position Greeks. */
  const [positionStrk, setPositionStrk] = useState(1);

  const [res, setRes] = useState<OptionsChainResponse | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshN, setRefreshN] = useState(0);

  const strkNotional = useMemo(
    () => (Number.isFinite(positionStrk) && positionStrk > 0 ? positionStrk : 1),
    [positionStrk]
  );

  useEffect(() => {
    const ac = new AbortController();
    const q = buildQuery({ expiryDays, volLookbackDays, strikeCount });
    void (async () => {
      setLoading(true);
      setErr(null);
      try {
        const r = await fetch(`/api/options-chain?${q}`, { signal: ac.signal });
        const j: unknown = await r.json();
        if (!r.ok) {
          setRes(null);
          const msg =
            typeof j === "object" &&
            j &&
            "error" in j &&
            typeof (j as { error?: unknown }).error === "string"
              ? (j as { error: string }).error
              : r.statusText;
          setErr(msg);
          return;
        }
        const data = j as OptionsChainResponse;
        if (!Array.isArray(data.chain)) {
          setRes(null);
          setErr("Invalid response");
          return;
        }
        setRes(data);
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return;
        setErr(e instanceof Error ? e.message : "Request failed");
        setRes(null);
      } finally {
        if (!ac.signal.aborted) setLoading(false);
      }
    })();
    return () => ac.abort();
  }, [expiryDays, refreshN, strikeCount, volLookbackDays]);

  return (
    <div className="max-w-7xl mx-auto flex flex-1 flex-col gap-5 px-4 py-6 sm:px-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
          STRK options (model)
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-500 dark:text-zinc-400">
          European Black–Scholes chain from CoinGecko spot and historical vol.
          Premiums and Greeks are theoretical, not market quotes. Risk-free
          rate is 0% (ann.).
        </p>
      </header>

      <section
        className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950/40"
        aria-label="Parameters"
      >
        <div className="flex w-full min-w-0 flex-col gap-3 sm:flex-row sm:items-end sm:gap-3">
          <label className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">Denomination</span>
            <select
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-900"
              value={denom}
              onChange={(e) => setDenom(e.target.value as Denom)}
            >
              <option value="usd">USD (per 1 STRK)</option>
              <option value="strk">STRK</option>
              <option value="btc">BTC</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">
              Time to expiry
            </span>
            <select
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-900"
              value={expiryDays}
              onChange={(e) => setExpiryDays(Number(e.target.value))}
            >
              {EXPIRYS.map((d) => (
                <option key={d} value={d}>
                  {EXPIRY_LABEL[d] ?? `${d} days`}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">Vol lookback</span>
            <select
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-3 py-2 dark:border-zinc-600 dark:bg-zinc-900"
              value={volLookbackDays}
              onChange={(e) => setVolLookbackDays(Number(e.target.value))}
            >
              {LOOKS.map((d) => (
                <option key={d} value={d}>
                  {d}d history
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">
              Strike radius (± steps)
            </span>
            <input
              type="number"
              min={1}
              max={25}
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2 py-2 text-center font-mono dark:border-zinc-600 dark:bg-zinc-900"
              value={strikeCount}
              onChange={(e) =>
                setStrikeCount(
                  Math.min(25, Math.max(1, Math.floor(Number(e.target.value) || 1)))
                )
              }
            />
          </label>
          <label className="flex min-w-0 flex-1 basis-0 flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">Contract (STRK)</span>
            <input
              type="number"
              min={0.0000001}
              step="any"
              className="w-full min-w-0 rounded-lg border border-zinc-200 bg-white px-2 py-2 text-center font-mono dark:border-zinc-600 dark:bg-zinc-900"
              value={positionStrk}
              onChange={(e) => {
                const v = e.target.valueAsNumber;
                if (Number.isFinite(v) && v > 0) setPositionStrk(v);
              }}
            />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-zinc-500 dark:text-zinc-400">
          <button
            type="button"
            onClick={() => setRefreshN((n) => n + 1)}
            className="rounded-lg bg-foreground px-3 py-1.5 text-sm text-background"
          >
            Refresh
          </button>
        </div>
      </section>

      {res && !loading && (
        <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-4 text-sm" role="status">
          <p>
            <span className="text-zinc-500 dark:text-zinc-400">STRK / USD</span>{" "}
            <span className="ml-1 font-mono text-foreground">
              {res.market.strkUsd.toLocaleString("en-US", { maximumFractionDigits: 6 })}
            </span>
          </p>
          <p>
            <span className="text-zinc-500 dark:text-zinc-400">BTC / USD</span>{" "}
            <span className="ml-1 font-mono text-foreground">
              {res.market.btcUsd.toLocaleString("en-US", { maximumFractionDigits: 0 })}
            </span>
          </p>
          <p>
            <span className="text-zinc-500 dark:text-zinc-400">σ used (annual)</span>{" "}
            <span className="ml-1 font-mono">
              {res.market.effectiveVolAnnual.toLocaleString("en-US", { style: "percent", maximumSignificantDigits: 4 })}
            </span>
            {res.market.historicalVolAnnual != null && !res.market.usedManualVol && (
              <span className="ml-1 text-zinc-400">
                (hist. {res.market.historicalVolAnnual.toLocaleString("en-US", { style: "percent", maximumSignificantDigits: 3 })})
              </span>
            )}
            {res.market.usedFallbackConstantVol && (
              <span className="ml-1 text-amber-600">(hist. unavailable → fallback 50%)</span>
            )}
            {res.market.usedManualVol && (
              <span className="ml-1 text-zinc-500">(manual override)</span>
            )}
          </p>
          <p>
            <span className="text-zinc-500 dark:text-zinc-400">As of</span>{" "}
            <time dateTime={res.asOf} className="ml-1 font-mono text-xs">
              {new Date(res.asOf).toLocaleString()}
            </time>
          </p>
        </div>
      )}

      {err && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-900 text-sm dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200">
          {err}
          {err.toLowerCase().includes("429") && (
            <p className="mt-1">You may be rate-limited. Wait a minute or set COINGECKO_API_KEY.</p>
          )}
        </div>
      )}

      {loading && (
        <p className="text-sm text-zinc-500">Loading chain…</p>
      )}

      {res && !loading && !err && (
        <div className="max-w-full space-y-2">
          <p
            className="text-sm text-foreground/90"
            role="status"
            aria-label="Reference spot and option pricing"
          >
            <span className="text-zinc-500 dark:text-zinc-400">Underlying (STRK) </span>
            <span className="font-mono font-semibold">
              ${fmtUsd(res.market.strkUsd)}
            </span>
            <span className="text-zinc-500 dark:text-zinc-400">
              {" "}
              per 1 STRK. Strike grid: center ${fmtUsd(res.params.strikeCenterUsd)}
              , step ${res.params.strikeStepUsd}, ±{res.params.strikeCount} steps
              {res.params.strikeTotal != null && (
                <> → {res.params.strikeTotal} rows</>
              )}
              . Price = intrinsic + extrinsic; total = model premium. Values
              below are for a position of {strkNotional.toLocaleString("en-US")}{" "}
              STRK.
            </span>
          </p>
          <div
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-zinc-600 dark:text-zinc-300"
            aria-label="Moneyness legend"
          >
            <span className="font-medium text-foreground/90">Calls: </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-emerald-200/90 ring-1 ring-emerald-500/40 dark:bg-emerald-900/50" />
              ITM (S &gt; K)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-zinc-200/90 ring-1 ring-zinc-400/30 dark:bg-zinc-800/50" />
              OTM
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-amber-200/90 ring-1 ring-amber-500/40 dark:bg-amber-950/50" />
              ≈ ATM (|S−K| ≤ ½ step)
            </span>
            <span className="w-full sm:w-auto sm:pl-2" />
            <span className="font-medium text-foreground/90">Puts: </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-rose-200/90 ring-1 ring-rose-500/40 dark:bg-rose-900/50" />
              ITM (K &gt; S)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-zinc-200/90 ring-1 ring-zinc-400/30 dark:bg-zinc-800/50" />
              OTM
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-4 rounded-sm bg-amber-200/90 ring-1 ring-amber-500/40 dark:bg-amber-950/50" />
              ≈ ATM
            </span>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                const csv = optionsChainToCsv(res, {
                  positionStrk: strkNotional,
                });
                const blob = new Blob([`\uFEFF${csv}`], {
                  type: "text/csv;charset=utf-8",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `strk-options-chain-${new Date()
                  .toISOString()
                  .slice(0, 10)}.csv`;
                a.click();
                URL.revokeObjectURL(url);
              }}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm text-foreground hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-900 dark:hover:bg-zinc-800"
              aria-label="Download current option chain and metadata as CSV"
            >
              Export CSV
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
            <table
              className="w-full min-w-[800px] border-collapse text-sm md:min-w-full"
            >
            <thead>
              <tr>
                <th
                  className="sticky left-0 z-10 bg-zinc-100/95 text-left text-xs font-semibold backdrop-blur dark:bg-zinc-900/90"
                  rowSpan={2}
                >
                  Strike
                </th>
                <th
                  className="border-b border-zinc-200 py-1 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300 dark:border-zinc-800"
                  colSpan={denom === "usd" ? 2 : 3}
                >
                  CALL
                </th>
                <th
                  className="border-b border-zinc-200 py-1 text-center text-xs font-semibold text-rose-700 dark:text-rose-300 dark:border-zinc-800"
                  colSpan={denom === "usd" ? 2 : 3}
                >
                  PUT
                </th>
                <th
                  className="border-b border-zinc-200 text-center text-xs font-semibold dark:border-zinc-800"
                  rowSpan={2}
                >
                  Vega
                  <span className="mt-0.5 block text-[0.7rem] font-normal text-zinc-500">
                    position, 1% vol
                  </span>
                </th>
              </tr>
              <tr>
                <th className="px-1 py-1.5 text-right text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  <span className="block">Price (USD)</span>
                  <span className="block text-[0.65rem] font-normal text-zinc-500">
                    in + ex = total
                  </span>
                </th>
                {denom !== "usd" && (
                  <th className="px-1 py-1.5 text-right text-xs text-zinc-500">
                    <span className="block">
                      {denom === "strk" ? "Price (STRK)" : "Price (BTC)"}
                    </span>
                    <span className="block text-[0.65rem] font-normal">in + ex = total</span>
                  </th>
                )}
                <th className="px-1 py-1.5 text-right text-xs text-zinc-500">
                  <span className="block">Δ</span>
                  <span className="block text-[0.65rem] font-normal">position</span>
                </th>
                <th className="px-1 py-1.5 text-right text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  <span className="block">Price (USD)</span>
                  <span className="block text-[0.65rem] font-normal text-zinc-500">
                    in + ex = total
                  </span>
                </th>
                {denom !== "usd" && (
                  <th className="px-1 py-1.5 text-right text-xs text-zinc-500">
                    <span className="block">
                      {denom === "strk" ? "Price (STRK)" : "Price (BTC)"}
                    </span>
                    <span className="block text-[0.65rem] font-normal">in + ex = total</span>
                  </th>
                )}
                <th className="px-1 py-1.5 text-right text-xs text-zinc-500">
                  <span className="block">Δ</span>
                  <span className="block text-[0.65rem] font-normal">position</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {res.chain.map((row) => {
                const { strkUsd, btcUsd } = res.market;
                const step = res.params.strikeStepUsd;
                const cM = moneynessCall(strkUsd, row.strike, step);
                const pM = moneynessPut(strkUsd, row.strike, step);
                const cBg = moneynessCellClass("call", cM);
                const pBg = moneynessCellClass("put", pM);
                const v = usdToDenom(
                  row.call.vegaPerOnePercentUsd * strkNotional,
                  denom,
                  strkUsd,
                  btcUsd
                );
                return (
                  <tr
                    key={row.strike}
                    className="border-t border-zinc-200 dark:border-zinc-800"
                  >
                    <td
                      className="sticky left-0 z-10 border-r border-zinc-200 bg-white/90 px-2 font-mono font-medium backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80"
                      title={
                        "Spot S=" +
                        strkUsd +
                        ", strike K=" +
                        row.strike +
                        " · call " +
                        cM +
                        ", put " +
                        pM
                      }
                    >
                      {row.strike.toLocaleString("en-US", { maximumFractionDigits: 6 })}
                    </td>
                    <OptionPriceCell
                      premiumUsd={row.call.premiumUsd}
                      spot={strkUsd}
                      strike={row.strike}
                      side="call"
                      displayDenom="usd"
                      strkUsd={strkUsd}
                      btcUsd={btcUsd}
                      toneClass="text-emerald-800 dark:text-emerald-200"
                      moneynessClass={cBg}
                      positionStrk={strkNotional}
                    />
                    {denom !== "usd" && (
                      <OptionPriceCell
                        premiumUsd={row.call.premiumUsd}
                        spot={strkUsd}
                        strike={row.strike}
                        side="call"
                        displayDenom={denom}
                        strkUsd={strkUsd}
                        btcUsd={btcUsd}
                        toneClass="text-emerald-800/90 dark:text-emerald-200/90"
                        moneynessClass={cBg}
                        positionStrk={strkNotional}
                      />
                    )}
                    <td className={STRESS_CELLS + " " + cBg}>
                      {fmtGreek(row.call.delta * strkNotional)}
                    </td>
                    <OptionPriceCell
                      premiumUsd={row.put.premiumUsd}
                      spot={strkUsd}
                      strike={row.strike}
                      side="put"
                      displayDenom="usd"
                      strkUsd={strkUsd}
                      btcUsd={btcUsd}
                      toneClass="text-rose-800 dark:text-rose-200"
                      moneynessClass={pBg}
                      positionStrk={strkNotional}
                    />
                    {denom !== "usd" && (
                      <OptionPriceCell
                        premiumUsd={row.put.premiumUsd}
                        spot={strkUsd}
                        strike={row.strike}
                        side="put"
                        displayDenom={denom}
                        strkUsd={strkUsd}
                        btcUsd={btcUsd}
                        toneClass="text-rose-800/90 dark:text-rose-200/90"
                        moneynessClass={pBg}
                        positionStrk={strkNotional}
                      />
                    )}
                    <td className={STRESS_CELLS + " " + pBg}>
                      {fmtGreek(row.put.delta * strkNotional)}
                    </td>
                    <td
                      className={
                        STRESS_CELLS +
                        " text-zinc-800 dark:text-zinc-200 bg-slate-50/60 dark:bg-slate-900/30"
                      }
                    >
                      <div className="flex flex-col items-end leading-tight">
                        <span>
                          {fmtUsd(row.call.vegaPerOnePercentUsd * strkNotional)}
                        </span>
                        {denom !== "usd" && (
                          <span className="text-xs text-zinc-500 dark:text-zinc-400">
                            {fmt(v, denom)}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
      )}
    </div>
  );
}
