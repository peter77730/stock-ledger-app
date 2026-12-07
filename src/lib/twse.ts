import "server-only";
import { cacheLife } from "next/cache";
import type { Quote } from "./quote-types";

type MisItem = {
  c: string; // 代號
  n: string; // 名稱
  z?: string; // 最近成交價，"-" 代表尚無
  y?: string; // 昨收
  b?: string; // 委買價 "12.3_12.25_..."
  ex: "tse" | "otc";
  t?: string; // 時間 HH:mm:ss
  d?: string; // 日期 yyyyMMdd
};

const num = (v: string | undefined) => {
  if (!v || v === "-") return null;
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** 證交所 MIS 即時報價（上市＋上櫃）。每個代號同時查 tse 與 otc，哪個有回就用哪個。 */
export async function fetchRealtime(codes: string[]): Promise<Record<string, Quote>> {
  const exCh = codes.flatMap((c) => [`tse_${c}.tw`, `otc_${c}.tw`]).join("|");
  const url = `https://mis.twse.com.tw/stock/api/getStockInfo.jsp?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0&_=${Date.now()}`;
  const res = await fetch(url, {
    cache: "no-store",
    headers: { "User-Agent": "Mozilla/5.0", Referer: "https://mis.twse.com.tw/stock/index.jsp" },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`MIS HTTP ${res.status}`);
  const data = (await res.json()) as { msgArray?: MisItem[] };
  const out: Record<string, Quote> = {};
  for (const it of data.msgArray ?? []) {
    if (!it.c || !it.n) continue;
    const last = num(it.z);
    const bid = num(it.b?.split("_")[0]);
    const prev = num(it.y);
    const [price, priceType] =
      last !== null ? [last, "realtime" as const]
      : bid !== null ? [bid, "bid" as const]
      : prev !== null ? [prev, "prevClose" as const]
      : [null, null];
    out[it.c] = {
      code: it.c,
      name: it.n.trim(),
      price,
      priceType,
      market: it.ex,
      time: it.d && it.t ? `${it.d.slice(0, 4)}/${it.d.slice(4, 6)}/${it.d.slice(6)} ${it.t}` : null,
    };
  }
  return out;
}

type DailyRow = { code: string; name: string; close: number | null; market: "tse" | "otc" };

/** 備援：證交所／櫃買中心 OpenAPI 每日收盤行情，快取數小時 */
async function fetchDailyAll(): Promise<DailyRow[]> {
  "use cache";
  cacheLife("hours");
  const [tse, otc] = await Promise.allSettled([
    fetch("https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL").then((r) => r.json()),
    fetch("https://www.tpex.org.tw/openapi/v1/tpex_mainboard_quotes").then((r) => r.json()),
  ]);
  const rows: DailyRow[] = [];
  if (tse.status === "fulfilled" && Array.isArray(tse.value)) {
    for (const r of tse.value as Record<string, string>[]) {
      rows.push({ code: r.Code, name: r.Name, close: num(r.ClosingPrice), market: "tse" });
    }
  }
  if (otc.status === "fulfilled" && Array.isArray(otc.value)) {
    for (const r of otc.value as Record<string, string>[]) {
      rows.push({ code: r.SecuritiesCompanyCode, name: r.CompanyName, close: num(r.Close), market: "otc" });
    }
  }
  return rows;
}

export async function fetchDailyClose(codes: string[]): Promise<Record<string, Quote>> {
  const rows = await fetchDailyAll();
  const want = new Set(codes);
  const out: Record<string, Quote> = {};
  for (const r of rows) {
    if (!want.has(r.code)) continue;
    out[r.code] = {
      code: r.code,
      name: r.name.trim(),
      price: r.close,
      priceType: r.close !== null ? "close" : null,
      market: r.market,
      time: null,
    };
  }
  return out;
}
