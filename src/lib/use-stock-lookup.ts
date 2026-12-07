"use client";
import { useEffect, useState } from "react";
import { CODE_PATTERN, type Quote } from "./quote-types";
import { fetchQuotes } from "./use-quotes";

/** 輸入股號後自動查股名與現價 */
export function useStockLookup(rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  const valid = CODE_PATTERN.test(code);
  const [result, setResult] = useState<{ code: string; quote: Quote | null; error?: string } | null>(null);

  useEffect(() => {
    if (!valid) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await fetchQuotes([code]);
        if (!cancelled) setResult({ code, quote: r.quotes[code] ?? null });
      } catch (e) {
        if (!cancelled) setResult({ code, quote: null, error: e instanceof Error ? e.message : "查詢失敗" });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [code, valid]);

  const current = result?.code === code ? result : null;
  const message = !valid
    ? code
      ? "股號格式不正確"
      : "輸入股號後會自動帶出股名"
    : !current
      ? "查詢中…"
      : current.error
        ? current.error
        : current.quote
          ? null
          : "找不到這個股號";
  return { code, valid, quote: current?.quote ?? null, loading: valid && !current, message };
}
