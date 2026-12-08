"use client";
import { useState } from "react";
import { money } from "@/lib/format";
import { importWorkbook, type ImportResult } from "@/lib/import-xlsx";
import type { AppData } from "@/lib/types";
import type { SyncStatus } from "@/lib/use-app-data";
import { MoneyInput } from "./money-input";
import { Card, btnPrimary } from "./ui";

export function SettingsView({ data, update, status, login, logout }: {
  data: AppData;
  update: (fn: (d: AppData) => AppData) => void;
  status: SyncStatus;
  login: () => void;
  logout: () => void;
}) {
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const loggedIn = status.kind === "synced" || status.kind === "saving";
  const s = data.settings;

  return (
    <div className="space-y-4">
      <Card title="Google 帳號">
        {loggedIn ? (
          <div className="space-y-2 text-sm">
            <p className="text-slate-600">資料已同步到你 Google 雲端硬碟的「股票收支 App 資料」試算表。</p>
            <div className="flex gap-2">
              {status.kind === "synced" && (
                <a
                  className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700"
                  href={`https://docs.google.com/spreadsheets/d/${status.sheetId}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  開啟試算表
                </a>
              )}
              <button type="button" onClick={logout} className="rounded-lg bg-slate-100 px-3 py-2 text-slate-500">
                登出
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="text-slate-600">登入後資料會存到你自己的 Google 雲端硬碟，換手機也不會不見。</p>
            <button type="button" onClick={login} className={`${btnPrimary} w-full`}>
              使用 Google 登入
            </button>
          </div>
        )}
      </Card>

      <Card title="手續費設定">
        <div className="divide-y divide-slate-100">
          <MoneyInput
            label="手續費折扣"
            hint="1＝不打折，0.6＝6 折"
            decimal
            value={s.feeDiscount}
            onChange={(v) => update((d) => ({ ...d, settings: { ...d.settings, feeDiscount: v > 0 && v <= 1 ? v : 1 } }))}
          />
          <MoneyInput
            label="最低手續費（元）"
            value={s.minFee}
            onChange={(v) => update((d) => ({ ...d, settings: { ...d.settings, minFee: Math.max(0, v) } }))}
          />
        </div>
        <p className="pt-2 text-xs text-slate-400">
          實拿＝市值－手續費（0.1425%×折扣，最低金額如上）－證交稅（股票 0.3%，00 開頭 ETF 0.1%）。
        </p>
      </Card>

      <Card title="匯入 Excel">
        <p className="text-sm text-slate-600">
          選擇原本的「貸款股票收支紀錄表.xlsx」，會匯入交易紀錄、貸款收支、ETF 持股、實際結餘、交割款與庫存股票。
        </p>
        <input
          type="file"
          accept=".xlsx"
          className="mt-3 block w-full text-sm"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            setPreview(null);
            setImportError(null);
            setDone(false);
            if (!f) return;
            try {
              setPreview(await importWorkbook(f));
            } catch (err) {
              setImportError(err instanceof Error ? err.message : "無法讀取檔案");
            }
          }}
        />
        {importError && <p className="pt-2 text-sm text-rose-600">{importError}</p>}
        {preview && (
          <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 text-sm">
            <p>交易紀錄 {preview.trades.length} 筆、貸款收支 {preview.loans.length} 筆、ETF 持股 {preview.etfs.length} 檔、庫存股票 {preview.holdings.length} 檔</p>
            {preview.actualBalance !== null && (
              <p>
                實際結餘 {money(preview.actualBalance)}、交割款 {money(preview.settlement ?? 0)}
              </p>
            )}
            {preview.holdings.length > 0 && (
              <p className="text-xs text-amber-700">原表的庫存只有市值沒有股數，匯入後請到「可用金額」補上股數。</p>
            )}
            <p className="text-xs text-rose-600">匯入會取代 App 裡目前的這些資料。</p>
            <button
              type="button"
              className={`${btnPrimary} w-full`}
              onClick={() => {
                update((d) => ({
                  ...d,
                  trades: preview.trades,
                  loans: preview.loans,
                  etfs: preview.etfs,
                  holdings: preview.holdings,
                  settings: {
                    ...d.settings,
                    actualBalance: preview.actualBalance ?? d.settings.actualBalance,
                    settlement: preview.settlement ?? d.settings.settlement,
                  },
                }));
                setPreview(null);
                setDone(true);
              }}
            >
              確認匯入
            </button>
          </div>
        )}
        {done && <p className="pt-2 text-sm text-emerald-700">匯入完成。</p>}
      </Card>
    </div>
  );
}
