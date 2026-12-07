"use client";
import { useState } from "react";
import { money } from "@/lib/format";
import { newId, today, type AppData, type Trade } from "@/lib/types";
import { useStockLookup } from "@/lib/use-stock-lookup";
import { Card, Pnl, Segmented, btnPrimary, inputCls } from "./ui";

function TradeForm({ initial, onSave, onCancel, onDelete }: {
  initial?: Trade;
  onSave: (t: Trade) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const [date, setDate] = useState(initial?.date ?? today());
  const [code, setCode] = useState(initial?.code ?? "");
  const [manualName, setManualName] = useState(initial?.name ?? "");
  const [amount, setAmount] = useState(initial ? String(Math.abs(initial.pnl)) : "");
  const [sign, setSign] = useState<"gain" | "loss">(initial && initial.pnl < 0 ? "loss" : "gain");
  const [note, setNote] = useState(initial?.note ?? "");
  const { quote, message, valid } = useStockLookup(code);
  // 查到股名就用查到的；查不到（例如已下市）可以手動輸入
  const name = quote?.name ?? manualName;
  const value = (Number.parseFloat(amount) || 0) * (sign === "loss" ? -1 : 1);

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid || !name || !amount) return;
        onSave({ id: initial?.id ?? newId(), date, code: code.trim().toUpperCase(), name, pnl: value, note });
        if (!initial) {
          setCode("");
          setManualName("");
          setAmount("");
          setNote("");
        }
      }}
    >
      <div className="flex gap-2">
        <input type="date" className={`${inputCls} flex-1`} value={date} onChange={(e) => setDate(e.target.value)} />
        <input
          className={`${inputCls} w-24 uppercase`}
          placeholder="股號"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
      {quote ? (
        <p className="text-sm text-slate-600">{quote.name}</p>
      ) : (
        <div className="space-y-1">
          <p className="text-sm text-slate-500">{message}</p>
          {valid && message === "找不到這個股號" && (
            <input
              className={`${inputCls} w-full`}
              placeholder="手動輸入股票名稱"
              value={manualName}
              onChange={(e) => setManualName(e.target.value)}
            />
          )}
        </div>
      )}
      <div className="flex gap-2">
        <div className="w-32">
          <Segmented
            value={sign}
            onChange={setSign}
            options={[
              { value: "gain", label: "獲利", activeClass: "bg-rose-600 text-white" },
              { value: "loss", label: "虧損" },
            ]}
          />
        </div>
        <input
          className={`${inputCls} min-w-0 flex-1 text-right`}
          placeholder="淨損益金額"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
        />
      </div>
      <input className={`${inputCls} w-full`} placeholder="備註（選填）" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex gap-2">
        <button type="submit" disabled={!valid || !name || !amount} className={`${btnPrimary} flex-1`}>
          {initial ? "儲存" : "新增交易"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg bg-slate-100 px-4 text-slate-600">
            取消
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => confirm("確定刪除這筆交易？") && onDelete()}
            className="rounded-lg bg-rose-50 px-4 text-rose-600"
          >
            刪除
          </button>
        )}
      </div>
    </form>
  );
}

export function TradesView({ data, update }: { data: AppData; update: (fn: (d: AppData) => AppData) => void }) {
  const [editing, setEditing] = useState<string | null>(null);
  const sorted = [...data.trades].sort((a, b) => b.date.localeCompare(a.date));
  const months = new Map<string, Trade[]>();
  for (const t of sorted) {
    const m = t.date.slice(0, 7) || "未填日期";
    months.set(m, [...(months.get(m) ?? []), t]);
  }

  return (
    <div className="space-y-4">
      <Card title="新增交易">
        <TradeForm onSave={(t) => update((d) => ({ ...d, trades: [...d.trades, t] }))} />
      </Card>

      {sorted.length === 0 && <p className="py-6 text-center text-sm text-slate-400">還沒有交易紀錄</p>}
      {[...months.entries()].map(([month, list]) => (
        <Card
          key={month}
          title={month}
          action={<Pnl value={list.reduce((s, t) => s + t.pnl, 0)} className="text-sm font-semibold" />}
        >
          <ul className="divide-y divide-slate-100">
            {list.map((t) =>
              editing === t.id ? (
                <li key={t.id} className="py-3">
                  <TradeForm
                    initial={t}
                    onCancel={() => setEditing(null)}
                    onDelete={() => {
                      update((d) => ({ ...d, trades: d.trades.filter((x) => x.id !== t.id) }));
                      setEditing(null);
                    }}
                    onSave={(nt) => {
                      update((d) => ({ ...d, trades: d.trades.map((x) => (x.id === t.id ? nt : x)) }));
                      setEditing(null);
                    }}
                  />
                </li>
              ) : (
                <li key={t.id}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                    onClick={() => setEditing(t.id)}
                  >
                    <div>
                      <div className="text-slate-800">
                        {t.name} <span className="text-xs text-slate-400">{t.code}</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {t.date.slice(5).replace("-", "/")}
                        {t.note && `　${t.note}`}
                      </div>
                    </div>
                    <Pnl value={t.pnl} className="font-medium" />
                  </button>
                </li>
              ),
            )}
          </ul>
        </Card>
      ))}
      {sorted.length > 0 && (
        <p className="text-center text-xs text-slate-400">
          共 {sorted.length} 筆，累計 {money(sorted.reduce((s, t) => s + t.pnl, 0))} 元
        </p>
      )}
    </div>
  );
}
