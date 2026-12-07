"use client";
import { estimateSell } from "@/lib/fees";
import { money } from "@/lib/format";
import { useAppData, type SyncStatus } from "@/lib/use-app-data";
import { useQuotes } from "@/lib/use-quotes";
import { AddHolding } from "./add-holding";
import { HoldingRow } from "./holding-row";
import { MoneyInput } from "./money-input";

function StatusBar({
  status,
  canLogin,
  onLogin,
  onLogout,
}: {
  status: SyncStatus;
  canLogin: boolean;
  onLogin: () => void;
  onLogout: () => void;
}) {
  const text: Record<SyncStatus["kind"], string> = {
    local: "未登入：資料只存在這支手機",
    connecting: "連線 Google 雲端中…",
    saving: "儲存中…",
    synced: "已同步到 Google 雲端",
    expired: "登入已過期，修改暫存在手機",
    error: "同步失敗",
  };
  const loggedIn = status.kind === "synced" || status.kind === "saving";
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <span>
        {text[status.kind]}
        {status.kind === "error" && `：${status.message}`}
        {status.kind === "synced" && (
          <>
            {"　"}
            <a
              className="text-emerald-700 underline"
              href={`https://docs.google.com/spreadsheets/d/${status.sheetId}`}
              target="_blank"
              rel="noreferrer"
            >
              開啟試算表
            </a>
          </>
        )}
      </span>
      {loggedIn ? (
        <button type="button" className="text-slate-400 underline" onClick={onLogout}>
          登出
        </button>
      ) : (
        status.kind !== "connecting" &&
        (canLogin ? (
          <button
            type="button"
            className="rounded-full bg-white px-3 py-1 font-medium text-slate-700 shadow-sm"
            onClick={onLogin}
          >
            {status.kind === "expired" ? "重新登入" : "Google 登入"}
          </button>
        ) : (
          <span className="text-amber-600">尚未設定 Google Client ID</span>
        ))
      )}
    </div>
  );
}

export function Calculator() {
  const { data, ready, status, update, login, logout, canLogin } = useAppData();
  const { settings, holdings } = data;
  const { quotes, loading, error, updatedAt, refresh } = useQuotes(holdings.map((h) => h.code));

  const estimates = holdings.map((h) => {
    const p = quotes[h.code]?.price;
    return p != null ? estimateSell(h.code, p, h.shares, settings) : null;
  });
  const pending = estimates.some((e) => e === null);
  const holdingsNet = estimates.reduce((sum, e) => sum + (e?.net ?? 0), 0);
  const available = settings.actualBalance + settings.settlement + holdingsNet - settings.targetBalance;

  const setSetting = (k: keyof typeof settings) => (v: number) =>
    update((d) => ({ ...d, settings: { ...d.settings, [k]: v } }));

  if (!ready) return null;

  return (
    <main className="mx-auto w-full max-w-md space-y-4 px-4 pb-10 pt-[max(1rem,env(safe-area-inset-top))]">
      <StatusBar status={status} canLogin={canLogin} onLogin={login} onLogout={logout} />

      <section className="rounded-2xl bg-emerald-700 p-5 text-white shadow">
        <div className="text-sm opacity-80">可用金額</div>
        <div className={`mt-1 text-4xl font-bold tabular-nums ${available < 0 ? "text-rose-200" : ""}`}>
          {money(available)}
        </div>
        <div className="mt-2 text-xs opacity-75">
          實際結餘＋交割款＋庫存實拿－目標結餘
          {pending && holdings.length > 0 && "（部分報價尚未取得）"}
        </div>
      </section>

      <section className="divide-y divide-slate-100 rounded-2xl bg-white px-4 shadow-sm">
        <MoneyInput label="實際結餘" value={settings.actualBalance} onChange={setSetting("actualBalance")} />
        <MoneyInput label="交割款" value={settings.settlement} onChange={setSetting("settlement")} />
        <MoneyInput
          label="目標結餘"
          hint="之後會改由貸款收支自動計算"
          value={settings.targetBalance}
          onChange={setSetting("targetBalance")}
        />
      </section>

      <section className="rounded-2xl bg-white px-4 pt-4 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">庫存股票</h2>
          <button
            type="button"
            onClick={refresh}
            disabled={loading || holdings.length === 0}
            className="text-sm text-emerald-700 disabled:text-slate-300"
          >
            {loading ? "更新中…" : "更新報價"}
          </button>
        </div>
        <p className="text-xs text-slate-400">
          {error
            ? error
            : updatedAt
              ? `報價更新於 ${updatedAt.toLocaleTimeString("zh-TW", { hour12: false })}，盤中每 30 秒自動更新`
              : "點股票可修改股數或刪除"}
        </p>
        {holdings.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">還沒有庫存，從下方新增</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {holdings.map((h, i) => (
              <HoldingRow
                key={h.code}
                holding={h}
                quote={quotes[h.code]}
                fees={settings}
                onChangeShares={(shares) =>
                  update((d) => ({
                    ...d,
                    holdings: d.holdings.map((x, j) => (j === i ? { ...x, shares } : x)),
                  }))
                }
                onRemove={() => update((d) => ({ ...d, holdings: d.holdings.filter((_, j) => j !== i) }))}
              />
            ))}
          </ul>
        )}
        <div className="flex justify-between border-t border-slate-100 py-3 text-sm">
          <span className="text-slate-500">庫存實拿合計</span>
          <span className="font-semibold tabular-nums text-slate-800">{money(holdingsNet)}</span>
        </div>
      </section>

      <AddHolding
        onAdd={(code, name, shares) =>
          update((d) => {
            const exists = d.holdings.some((h) => h.code === code);
            return {
              ...d,
              holdings: exists
                ? d.holdings.map((h) => (h.code === code ? { ...h, name, shares: h.shares + shares } : h))
                : [...d.holdings, { code, name, shares, note: "" }],
            };
          })
        }
      />

      <details className="rounded-2xl bg-white px-4 py-3 text-sm shadow-sm">
        <summary className="cursor-pointer font-semibold text-slate-800">手續費設定</summary>
        <div className="divide-y divide-slate-100">
          <MoneyInput
            label="手續費折扣"
            hint="1＝不打折，0.6＝6 折"
            value={settings.feeDiscount}
            onChange={(v) => setSetting("feeDiscount")(v > 0 && v <= 1 ? v : 1)}
          />
          <MoneyInput label="最低手續費（元）" value={settings.minFee} onChange={setSetting("minFee")} />
        </div>
        <p className="pt-2 text-xs text-slate-400">
          實拿＝市值－手續費（0.1425%×折扣，最低金額如上）－證交稅（股票 0.3%，00 開頭 ETF 0.1%）。
        </p>
      </details>
    </main>
  );
}
