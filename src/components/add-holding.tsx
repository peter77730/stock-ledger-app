"use client";
import { useEffect, useState } from "react";
import { price as fmtPrice } from "@/lib/format";
import { CODE_PATTERN, type Quote } from "@/lib/quote-types";
import { fetchQuotes } from "@/lib/use-quotes";

/** 新增庫存：輸入股號自動帶出股名與現價 */
export function AddHolding({ onAdd }: { onAdd: (code: string, name: string, shares: number) => void }) {
  const [code, setCode] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<"lot" | "share">("lot");
  const [lookup, setLookup] = useState<{ code: string; quote: Quote | null; error?: string } | null>(null);

  const normalized = code.trim().toUpperCase();
  const valid = CODE_PATTERN.test(normalized);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await fetchQuotes([normalized]);
        if (!cancelled) setLookup({ code: normalized, quote: r.quotes[normalized] ?? null });
      } catch (e) {
        if (!cancelled)
          setLookup({ code: normalized, quote: null, error: e instanceof Error ? e.message : "查詢失敗" });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [normalized, valid]);

  const current = lookup?.code === normalized ? lookup : null;
  const quote = current?.quote ?? null;
  const shares = Math.round((Number.parseFloat(qty) || 0) * (unit === "lot" ? 1000 : 1));
  const canAdd = Boolean(quote) && shares > 0;

  return (
    <form
      className="space-y-3 rounded-2xl bg-white p-4 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        if (!quote || shares <= 0) return;
        onAdd(quote.code, quote.name, shares);
        setCode("");
        setQty("");
      }}
    >
      <h2 className="font-semibold text-slate-800">新增庫存</h2>
      <div className="flex gap-2">
        <input
          className="w-28 rounded-lg border border-slate-200 px-3 py-2 text-base uppercase focus:border-emerald-500 focus:outline-none"
          placeholder="股號"
          inputMode="text"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <input
          className="min-w-0 flex-1 rounded-lg border border-slate-200 px-3 py-2 text-right text-base focus:border-emerald-500 focus:outline-none"
          placeholder="數量"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))}
        />
        <div className="flex overflow-hidden rounded-lg border border-slate-200 text-sm">
          {(["lot", "share"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`px-3 ${unit === u ? "bg-emerald-600 text-white" : "bg-white text-slate-600"}`}
            >
              {u === "lot" ? "張" : "股"}
            </button>
          ))}
        </div>
      </div>
      <p className="min-h-5 text-sm text-slate-500">
        {!valid
          ? normalized
            ? "股號格式不正確"
            : "輸入股號後會自動帶出股名"
          : !current
            ? "查詢中…"
            : current.error
              ? current.error
              : quote
                ? `${quote.name}${quote.price !== null ? `　現價 ${fmtPrice(quote.price)}` : ""}`
                : "找不到這個股號"}
      </p>
      <button
        type="submit"
        disabled={!canAdd}
        className="w-full rounded-lg bg-emerald-600 py-2.5 font-medium text-white disabled:bg-slate-300"
      >
        加入庫存
      </button>
    </form>
  );
}
