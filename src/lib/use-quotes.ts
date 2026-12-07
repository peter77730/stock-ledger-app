"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { isTradingTime } from "./format";
import type { Quote } from "./quote-types";

export async function fetchQuotes(codes: string[]): Promise<{ quotes: Record<string, Quote>; notFound: string[] }> {
  const res = await fetch(`/api/quote?codes=${codes.join(",")}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`報價服務錯誤（${res.status}）`);
  return res.json();
}

/** 取得多檔報價；盤中每 30 秒自動更新 */
export function useQuotes(codes: string[]) {
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const key = [...codes].sort().join(",");
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);

  const refresh = useCallback(async (k: string = keyRef.current) => {
    if (!k) return;
    setLoading(true);
    try {
      const r = await fetchQuotes(k.split(","));
      setQuotes((prev) => ({ ...prev, ...r.quotes }));
      setError(null);
      setUpdatedAt(new Date());
    } catch (e) {
      setError(e instanceof Error ? e.message : "報價更新失敗");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!key) return;
    const first = setTimeout(() => refresh(key), 0);
    const timer = setInterval(() => {
      if (isTradingTime() && document.visibilityState === "visible") refresh(key);
    }, 30_000);
    const onVisible = () => document.visibilityState === "visible" && refresh(key);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, refresh]);

  return { quotes, loading, error, updatedAt, refresh: () => refresh(key) };
}
