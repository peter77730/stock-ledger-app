import type { NextRequest } from "next/server";
import { CODE_PATTERN, type Quote } from "@/lib/quote-types";
import { fetchDailyClose, fetchRealtime } from "@/lib/twse";

// GET /api/quote?codes=6140,5230
export async function GET(req: NextRequest) {
  const codes = [
    ...new Set(
      (req.nextUrl.searchParams.get("codes") ?? "")
        .split(",")
        .map((c) => c.trim().toUpperCase())
        .filter((c) => CODE_PATTERN.test(c)),
    ),
  ].slice(0, 30);

  if (codes.length === 0) {
    return Response.json({ error: "請提供股號，例如 ?codes=2330,6140" }, { status: 400 });
  }

  let quotes: Record<string, Quote> = {};
  try {
    quotes = await fetchRealtime(codes);
  } catch (e) {
    console.error("[quote] MIS 即時報價失敗", e);
  }

  // 即時報價沒拿到的代號，改用每日收盤資料補
  const missing = codes.filter((c) => !quotes[c] || quotes[c].price === null);
  if (missing.length > 0) {
    try {
      const daily = await fetchDailyClose(missing);
      for (const c of missing) {
        if (daily[c] && (!quotes[c] || daily[c].price !== null)) quotes[c] = daily[c];
      }
    } catch (e) {
      console.error("[quote] OpenAPI 收盤資料失敗", e);
    }
  }

  return Response.json(
    { quotes, notFound: codes.filter((c) => !quotes[c]) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
