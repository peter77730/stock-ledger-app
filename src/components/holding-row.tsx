"use client";
import { useState } from "react";
import { estimateSell, type FeeSettings } from "@/lib/fees";
import { money, price as fmtPrice, sharesLabel } from "@/lib/format";
import type { Holding } from "@/lib/types";
import { PRICE_TYPE_LABEL, type Quote } from "@/lib/quote-types";

export function HoldingRow({
  holding,
  quote,
  fees,
  onChangeShares,
  onRemove,
}: {
  holding: Holding;
  quote: Quote | undefined;
  fees: FeeSettings;
  onChangeShares: (shares: number) => void;
  onRemove: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const p = quote?.price ?? null;
  const est = p !== null ? estimateSell(holding.code, p, holding.shares, fees) : null;

  return (
    <li className="py-3">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 text-left"
        onClick={() => {
          setDraft(String(holding.shares));
          setEditing((v) => !v);
        }}
      >
        <div>
          <div className="font-medium text-slate-800">
            {quote?.name || holding.name} <span className="text-sm text-slate-400">{holding.code}</span>
          </div>
          <div className="text-xs text-slate-500">
            {holding.shares > 0 ? sharesLabel(holding.shares) : <span className="text-amber-600">請點這裡輸入股數</span>}
            {p !== null && quote?.priceType && (
              <>
                　{PRICE_TYPE_LABEL[quote.priceType]} {fmtPrice(p)}
              </>
            )}
          </div>
        </div>
        <div className="text-right tabular-nums">
          {est && holding.shares > 0 ? (
            <>
              <div className="font-semibold text-slate-800">{money(est.net)}</div>
              <div className="text-xs text-slate-400">
                市值 {money(est.gross)}－費稅 {money(est.fee + est.tax)}
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-400">{holding.shares > 0 ? "取得報價中" : "—"}</div>
          )}
        </div>
      </button>
      {editing && (
        <div className="mt-3 flex items-center gap-2">
          <input
            className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-right text-base"
            inputMode="numeric"
            value={draft}
            onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))}
          />
          <span className="text-sm text-slate-500">股</span>
          <button
            type="button"
            className="rounded-lg bg-emerald-600 px-3 py-2 text-sm text-white"
            onClick={() => {
              const n = Number.parseInt(draft, 10);
              if (n > 0) onChangeShares(n);
              setEditing(false);
            }}
          >
            儲存
          </button>
          <button
            type="button"
            className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600"
            onClick={() => {
              if (confirm(`確定要刪除 ${holding.name}（${holding.code}）？`)) onRemove();
            }}
          >
            刪除
          </button>
        </div>
      )}
    </li>
  );
}
