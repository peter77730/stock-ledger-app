"use client";
import { useState } from "react";
import { exportLoanPng } from "@/lib/export-png";
import { estimateSell } from "@/lib/fees";
import { money, price as fmtPrice, sharesLabel } from "@/lib/format";
import { loanSummary } from "@/lib/stats";
import { newId, today, type AppData, type EtfHolding, type LoanEntry } from "@/lib/types";
import { useStockLookup } from "@/lib/use-stock-lookup";
import type { QuotesState } from "./calculator";
import { Card, Pnl, Segmented, Stat, btnPrimary, inputCls } from "./ui";

type Update = (fn: (d: AppData) => AppData) => void;

function LoanForm({ initial, onSave, onCancel, onDelete }: {
  initial?: LoanEntry;
  onSave: (l: LoanEntry) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const [kind, setKind] = useState<LoanEntry["kind"]>(initial?.kind ?? "income");
  const [date, setDate] = useState(initial?.date ?? today());
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [item, setItem] = useState(initial?.item ?? "");
  const [note, setNote] = useState(initial?.note ?? "");
  const ok = Number.parseFloat(amount) > 0 && item.trim();
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        onSave({ id: initial?.id ?? newId(), kind, date, amount: Number.parseFloat(amount), item: item.trim(), note });
        if (!initial) {
          setAmount("");
          setItem("");
          setNote("");
        }
      }}
    >
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: "income", label: "收入（＋）", activeClass: "bg-rose-600 text-white" },
          { value: "expense", label: "支出（−）" },
        ]}
      />
      <div className="flex gap-2">
        <input type="date" className={`${inputCls} flex-1`} value={date} onChange={(e) => setDate(e.target.value)} />
        <input
          className={`${inputCls} w-36 text-right`}
          placeholder="金額"
          inputMode="numeric"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
        />
      </div>
      <input
        className={`${inputCls} w-full`}
        placeholder="項目，例如：股利（0056）、貸款償還"
        value={item}
        onChange={(e) => setItem(e.target.value)}
      />
      <input className={`${inputCls} w-full`} placeholder="備註（選填）" value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="flex gap-2">
        <button type="submit" disabled={!ok} className={`${btnPrimary} flex-1`}>
          {initial ? "儲存" : "新增"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg bg-slate-100 px-4 text-slate-600">
            取消
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => confirm("確定刪除這筆紀錄？") && onDelete()}
            className="rounded-lg bg-rose-50 px-4 text-rose-600"
          >
            刪除
          </button>
        )}
      </div>
    </form>
  );
}

function EtfForm({ initial, onSave, onCancel, onDelete }: {
  initial?: EtfHolding;
  onSave: (e: EtfHolding) => void;
  onCancel?: () => void;
  onDelete?: () => void;
}) {
  const [code, setCode] = useState(initial?.code ?? "");
  const [lots, setLots] = useState(initial ? String(initial.shares / 1000) : "");
  const [avg, setAvg] = useState(initial ? String(initial.avgPrice) : "");
  const { quote, message, valid } = useStockLookup(code);
  const shares = Math.round((Number.parseFloat(lots) || 0) * 1000);
  const ok = valid && shares > 0 && Number.parseFloat(avg) > 0;
  return (
    <form
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ok) return;
        onSave({
          code: code.trim().toUpperCase(),
          name: quote?.name ?? initial?.name ?? "",
          shares,
          avgPrice: Number.parseFloat(avg),
        });
        if (!initial) {
          setCode("");
          setLots("");
          setAvg("");
        }
      }}
    >
      <div className="flex gap-2">
        <input
          className={`${inputCls} w-24 uppercase`}
          placeholder="股號"
          autoCapitalize="characters"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <input
          className={`${inputCls} min-w-0 flex-1 text-right`}
          placeholder="張數"
          inputMode="decimal"
          value={lots}
          onChange={(e) => setLots(e.target.value.replace(/[^\d.]/g, ""))}
        />
        <input
          className={`${inputCls} min-w-0 flex-1 text-right`}
          placeholder="成交均價"
          inputMode="decimal"
          value={avg}
          onChange={(e) => setAvg(e.target.value.replace(/[^\d.]/g, ""))}
        />
      </div>
      <p className="text-sm text-slate-500">{quote ? quote.name : message}</p>
      <div className="flex gap-2">
        <button type="submit" disabled={!ok} className={`${btnPrimary} flex-1`}>
          {initial ? "儲存" : "加入持股"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg bg-slate-100 px-4 text-slate-600">
            取消
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            onClick={() => confirm("確定刪除這檔持股？") && onDelete()}
            className="rounded-lg bg-rose-50 px-4 text-rose-600"
          >
            刪除
          </button>
        )}
      </div>
    </form>
  );
}

/** 收入或支出明細（各自分開列出） */
function LoanList({ kind, title, total, data, update }: {
  kind: LoanEntry["kind"];
  title: string;
  total: number;
  data: AppData;
  update: Update;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const list = data.loans.filter((l) => l.kind === kind).sort((a, b) => b.date.localeCompare(a.date));
  const visible = showAll ? list : list.slice(0, 10);

  return (
    <Card
      title={title}
      action={
        <span className={`text-sm font-semibold tabular-nums ${kind === "income" ? "text-rose-600" : "text-slate-700"}`}>
          {kind === "income" ? "+" : "−"}
          {money(total)}
        </span>
      }
    >
      {list.length === 0 ? (
        <p className="py-2 text-sm text-slate-400">還沒有紀錄</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {visible.map((l) =>
            editing === l.id ? (
              <li key={l.id} className="py-3">
                <LoanForm
                  initial={l}
                  onCancel={() => setEditing(null)}
                  onDelete={() => {
                    update((d) => ({ ...d, loans: d.loans.filter((x) => x.id !== l.id) }));
                    setEditing(null);
                  }}
                  onSave={(nl) => {
                    update((d) => ({ ...d, loans: d.loans.map((x) => (x.id === l.id ? nl : x)) }));
                    setEditing(null);
                  }}
                />
              </li>
            ) : (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => setEditing(l.id)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left"
                >
                  <div>
                    <div className="text-slate-800">{l.item}</div>
                    <div className="text-xs text-slate-400">
                      {l.date}
                      {l.note && `　${l.note}`}
                    </div>
                  </div>
                  <span className={`font-medium tabular-nums ${kind === "income" ? "text-rose-600" : "text-slate-800"}`}>
                    {money(l.amount)}
                  </span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {list.length > 10 && (
        <button type="button" onClick={() => setShowAll((v) => !v)} className="w-full pt-3 text-sm text-emerald-700">
          {showAll ? "收合" : `顯示全部 ${list.length} 筆`}
        </button>
      )}
    </Card>
  );
}

export function LoansView({ data, update, q }: { data: AppData; update: Update; q: QuotesState }) {
  const [editingEtf, setEditingEtf] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const s = loanSummary(data.loans);

  const etfRows = data.etfs.map((e) => {
    const p = q.quotes[e.code]?.price ?? null;
    const est = p !== null ? estimateSell(e.code, p, e.shares, data.settings) : null;
    const cost = Math.round(e.avgPrice * e.shares);
    return { e, p, est, cost, pnl: est ? est.net - cost : null };
  });
  const etfCost = etfRows.reduce((a, r) => a + r.cost, 0);
  const etfValue = etfRows.reduce((a, r) => a + (r.est?.gross ?? 0), 0);
  const etfPnl = etfRows.reduce((a, r) => a + (r.pnl ?? 0), 0);

  return (
    <div className="space-y-4">
      <Card
        title="貸款收支"
        action={
          <button
            type="button"
            disabled={exporting}
            onClick={async () => {
              setExporting(true);
              try {
                await exportLoanPng(data, q.quotes);
              } catch (e) {
                alert(e instanceof Error ? e.message : "匯出失敗");
              } finally {
                setExporting(false);
              }
            }}
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-700 disabled:text-slate-300"
          >
            {exporting ? "產生中…" : "匯出 PNG"}
          </button>
        }
      >
        <div className="grid grid-cols-3 gap-2">
          <Stat label="收入合計">
            <span className="tabular-nums text-rose-600">{money(s.income)}</span>
          </Stat>
          <Stat label="支出合計">
            <span className="tabular-nums">{money(s.expense)}</span>
          </Stat>
          <Stat label="結餘">
            <span className="tabular-nums">{money(s.balance)}</span>
          </Stat>
        </div>
        <p className="pt-2 text-xs text-slate-400">結餘會自動帶入「可用金額」的目標結餘。</p>
      </Card>

      <Card
        title="ETF 持股"
        action={<span className="text-xs text-slate-400">損益已扣賣出費稅</span>}
      >
        {etfRows.length === 0 ? (
          <p className="py-2 text-sm text-slate-400">還沒有持股</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {etfRows.map(({ e, p, est, cost, pnl }) =>
              editingEtf === e.code ? (
                <li key={e.code} className="py-3">
                  <EtfForm
                    initial={e}
                    onCancel={() => setEditingEtf(null)}
                    onDelete={() => {
                      update((d) => ({ ...d, etfs: d.etfs.filter((x) => x.code !== e.code) }));
                      setEditingEtf(null);
                    }}
                    onSave={(ne) => {
                      update((d) => ({ ...d, etfs: d.etfs.map((x) => (x.code === e.code ? ne : x)) }));
                      setEditingEtf(null);
                    }}
                  />
                </li>
              ) : (
                <li key={e.code}>
                  <button
                    type="button"
                    onClick={() => setEditingEtf(e.code)}
                    className="flex w-full items-start justify-between gap-3 py-2.5 text-left"
                  >
                    <div>
                      <div className="text-slate-800">
                        {q.quotes[e.code]?.name || e.name || e.code}{" "}
                        <span className="text-xs text-slate-400">{e.code}</span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {sharesLabel(e.shares)}　均價 {fmtPrice(e.avgPrice)}
                        {p !== null && `　現價 ${fmtPrice(p)}`}
                      </div>
                    </div>
                    <div className="text-right">
                      {pnl !== null ? <Pnl value={pnl} className="font-medium" /> : <span className="text-sm text-slate-400">取得報價中</span>}
                      <div className="text-xs tabular-nums text-slate-400">
                        {est ? `市值 ${money(est.gross)}` : `成本 ${money(cost)}`}
                      </div>
                    </div>
                  </button>
                </li>
              ),
            )}
          </ul>
        )}
        {etfRows.length > 0 && (
          <div className="flex justify-between border-t border-slate-100 pt-3 text-sm">
            <span className="text-slate-500">
              成本 {money(etfCost)}／市值 {money(etfValue)}
            </span>
            <Pnl value={etfPnl} className="font-semibold" />
          </div>
        )}
        <details className="mt-3 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-sm text-emerald-700">新增持股</summary>
          <div className="pt-3">
            <EtfForm
              onSave={(ne) =>
                update((d) => ({
                  ...d,
                  etfs: d.etfs.some((x) => x.code === ne.code)
                    ? d.etfs.map((x) => (x.code === ne.code ? ne : x))
                    : [...d.etfs, ne],
                }))
              }
            />
          </div>
        </details>
      </Card>

      <Card title="新增收支">
        <LoanForm onSave={(l) => update((d) => ({ ...d, loans: [...d.loans, l] }))} />
      </Card>

      <LoanList kind="income" title="收入明細" total={s.income} data={data} update={update} />
      <LoanList kind="expense" title="支出明細" total={s.expense} data={data} update={update} />
    </div>
  );
}
