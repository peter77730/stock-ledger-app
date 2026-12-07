"use client";
import { useState } from "react";
import { money } from "@/lib/format";
import { byMonth, byStock, overview } from "@/lib/stats";
import type { AppData } from "@/lib/types";
import { Card, Pnl, Segmented, Stat } from "./ui";

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—");

export function StatsView({ data }: { data: AppData }) {
  const [sort, setSort] = useState<"first" | "pnl">("first");
  const o = overview(data.trades);
  const stocks = byStock(data.trades);
  if (sort === "pnl") stocks.sort((a, b) => b.total - a.total);
  const months = byMonth(data.trades);
  const maxAbs = Math.max(1, ...months.map((m) => Math.abs(m.total)));

  return (
    <div className="space-y-4">
      <Card title="損益總覽">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="累計淨損益">
            <Pnl value={o.total} />
          </Stat>
          <Stat label="交易筆數／勝率">
            <span className="tabular-nums">
              {o.count} 筆／{pct(o.wins, o.count)}
            </span>
          </Stat>
          <Stat label="獲利合計">
            <Pnl value={o.profit} />
          </Stat>
          <Stat label="虧損合計">
            <Pnl value={o.loss} />
          </Stat>
        </div>
      </Card>

      <Card title="每月統計">
        {months.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">還沒有交易紀錄</p>
        ) : (
          <ul className="space-y-2">
            {months.map((m) => (
              <li key={m.month} className="grid grid-cols-[4.5rem_1fr_5.5rem] items-center gap-2 text-sm">
                <span className="text-slate-600">{m.month}</span>
                <div className="h-2 rounded-full bg-slate-100">
                  <div
                    className={`h-2 rounded-full ${m.total >= 0 ? "bg-rose-400" : "bg-emerald-400"}`}
                    style={{ width: `${(Math.abs(m.total) / maxAbs) * 100}%` }}
                  />
                </div>
                <span className="text-right">
                  <Pnl value={m.total} />
                  <span className="block text-xs text-slate-400">{m.count} 筆</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card
        title="個股統計"
        action={
          <div className="w-40">
            <Segmented
              value={sort}
              onChange={setSort}
              options={[
                { value: "first", label: "依時間" },
                { value: "pnl", label: "依損益" },
              ]}
            />
          </div>
        }
      >
        {stocks.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">還沒有交易紀錄</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {stocks.map((s) => (
              <li key={`${s.name}|${s.code}`} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <div className="text-slate-800">
                    {s.name} <span className="text-xs text-slate-400">{s.code}</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {s.count} 次，獲利 {s.wins} 次，勝率 {pct(s.wins, s.count)}
                  </div>
                </div>
                <Pnl value={s.total} className="font-medium" />
              </li>
            ))}
          </ul>
        )}
        {stocks.length > 0 && (
          <p className="pt-2 text-right text-xs text-slate-400">共 {stocks.length} 檔，累計 {money(o.total)} 元</p>
        )}
      </Card>
    </div>
  );
}
