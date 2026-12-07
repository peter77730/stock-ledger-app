"use client";
import { estimateSell } from "@/lib/fees";
import { money } from "@/lib/format";
import type { Quote } from "@/lib/quote-types";
import { loanSummary } from "@/lib/stats";
import type { AppData } from "@/lib/types";
import { AddHolding } from "./add-holding";
import { HoldingRow } from "./holding-row";
import { MoneyInput } from "./money-input";
import { Card } from "./ui";

export type QuotesState = {
  quotes: Record<string, Quote>;
  loading: boolean;
  error: string | null;
  updatedAt: Date | null;
  refresh: () => void;
};

export function Calculator({ data, update, q, goLoans }: {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  q: QuotesState;
  goLoans: () => void;
}) {
  const { settings, holdings } = data;
  const target = loanSummary(data.loans).balance;
  const estimates = holdings.map((h) => {
    const p = q.quotes[h.code]?.price;
    return p != null ? estimateSell(h.code, p, h.shares, settings) : null;
  });
  const pending = holdings.some((h, i) => h.shares > 0 && estimates[i] === null);
  const holdingsNet = estimates.reduce((sum, e) => sum + (e?.net ?? 0), 0);
  const available = settings.actualBalance + settings.settlement + holdingsNet - target;

  const setSetting = (k: "actualBalance" | "settlement") => (v: number) =>
    update((d) => ({ ...d, settings: { ...d.settings, [k]: v } }));

  return (
    <div className="space-y-4">
      <section className="rounded-2xl bg-emerald-700 p-5 text-white shadow">
        <div className="text-sm opacity-80">可用金額</div>
        <div className={`mt-1 text-4xl font-bold tabular-nums ${available < 0 ? "text-rose-200" : ""}`}>
          {money(available)}
        </div>
        <div className="mt-2 text-xs opacity-75">
          實際結餘＋交割款＋庫存實拿－目標結餘
          {pending && "（部分報價尚未取得）"}
        </div>
      </section>

      <section className="divide-y divide-slate-100 rounded-2xl bg-white px-4 shadow-sm">
        <MoneyInput label="實際結餘" value={settings.actualBalance} onChange={setSetting("actualBalance")} />
        <MoneyInput label="交割款" value={settings.settlement} onChange={setSetting("settlement")} />
        <button type="button" onClick={goLoans} className="flex w-full items-center justify-between py-3 text-left">
          <span className="text-sm text-slate-600">
            目標結餘
            <span className="block text-xs text-slate-400">自動帶入貸款收支的結餘 ›</span>
          </span>
          <span className="pr-3 text-base tabular-nums">{money(target)}</span>
        </button>
      </section>

      <Card
        title="庫存股票"
        action={
          <button
            type="button"
            onClick={q.refresh}
            disabled={q.loading || holdings.length === 0}
            className="text-sm text-emerald-700 disabled:text-slate-300"
          >
            {q.loading ? "更新中…" : "更新報價"}
          </button>
        }
      >
        <p className="text-xs text-slate-400">
          {q.error
            ? q.error
            : q.updatedAt
              ? `報價更新於 ${q.updatedAt.toLocaleTimeString("zh-TW", { hour12: false })}，盤中每 30 秒自動更新`
              : "點股票可修改股數或刪除"}
        </p>
        {holdings.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">還沒有庫存，從下方新增</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {holdings.map((h, i) => (
              <HoldingRow
                key={h.code}
                holding={h}
                quote={q.quotes[h.code]}
                fees={settings}
                onChangeShares={(shares) =>
                  update((d) => ({ ...d, holdings: d.holdings.map((x, j) => (j === i ? { ...x, shares } : x)) }))
                }
                onRemove={() => update((d) => ({ ...d, holdings: d.holdings.filter((_, j) => j !== i) }))}
              />
            ))}
          </ul>
        )}
        <div className="flex justify-between border-t border-slate-100 pt-3 text-sm">
          <span className="text-slate-500">庫存實拿合計</span>
          <span className="font-semibold tabular-nums text-slate-800">{money(holdingsNet)}</span>
        </div>
      </Card>

      <AddHolding
        onAdd={(code, name, shares) =>
          update((d) => {
            const exists = d.holdings.some((h) => h.code === code);
            return {
              ...d,
              holdings: exists
                ? d.holdings.map((h) => (h.code === code ? { ...h, name, shares: h.shares + shares } : h))
                : [...d.holdings, { code, name, shares, note: "" }],
            };
          })
        }
      />
    </div>
  );
}
