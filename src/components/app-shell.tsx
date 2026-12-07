"use client";
import { useEffect, useState } from "react";
import { inAppBrowser, openInExternalBrowser } from "@/lib/google";
import { useAppData, type SyncStatus } from "@/lib/use-app-data";
import { useQuotes } from "@/lib/use-quotes";
import { Calculator } from "./calculator";
import { LoansView } from "./loans-view";
import { SettingsView } from "./settings-view";
import { StatsView } from "./stats-view";
import { TradesView } from "./trades-view";

const TABS = [
  { id: "calc", label: "可用金額", icon: "M12 6v12m-3-2.8.9.6c1.2.9 3 .9 4.2 0 1.2-.9 1.2-2.3 0-3.2-.6-.4-1.4-.7-2.1-.7-.7 0-1.4-.2-1.9-.7-1.1-.9-1.1-2.3 0-3.2s2.9-.9 4 0l.4.4M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
  { id: "trades", label: "交易", icon: "M3 7h14m0 0-4-4m4 4-4 4M21 17H7m0 0 4-4m-4 4 4 4" },
  { id: "stats", label: "統計", icon: "M3 3v18h18M7 15l4-4 3 3 6-6" },
  { id: "loans", label: "貸款", icon: "M3 10h18M5 10V20m4-10v10m6-10v10m4-10v10M2 21h20M12 2 2 8h20L12 2Z" },
  { id: "settings", label: "設定", icon: "M4 6h16M4 12h16M4 18h16" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function StatusLine({ status, onLogin }: { status: SyncStatus; onLogin: () => void }) {
  const text = {
    local: "未登入：資料只存在這支手機",
    connecting: "連線 Google 雲端中…",
    saving: "儲存中…",
    synced: "已同步到 Google 雲端",
    error: "同步失敗",
  }[status.kind];
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
      <span className="truncate">
        {text}
        {status.kind === "error" && `：${status.message}`}
      </span>
      {(status.kind === "local" || status.kind === "error") && (
        <button type="button" onClick={onLogin} className="shrink-0 rounded-full bg-white px-3 py-1 font-medium text-slate-700 shadow-sm">
          Google 登入
        </button>
      )}
    </div>
  );
}

export function AppShell() {
  const { data, ready, status, update, login, logout } = useAppData();
  const [tab, setTab] = useState<TabId>("calc");
  const [inApp, setInApp] = useState<ReturnType<typeof inAppBrowser>>(null);
  const codes = [...new Set([...data.holdings.map((h) => h.code), ...data.etfs.map((e) => e.code)])];
  const q = useQuotes(codes);

  useEffect(() => {
    const t = setTimeout(() => {
      setInApp(inAppBrowser());
      const h = window.location.hash.slice(1);
      if (TABS.some((x) => x.id === h)) setTab(h as TabId);
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const go = (id: TabId) => {
    setTab(id);
    history.replaceState(null, "", `#${id}`);
    window.scrollTo(0, 0);
  };

  if (!ready) return null;

  return (
    <>
      <main className="mx-auto w-full max-w-md space-y-4 px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))]">
        {inApp && (
          <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            {inApp === "line" ? (
              <>
                LINE 內建瀏覽器無法使用 Google 登入。
                <button type="button" onClick={openInExternalBrowser} className="ml-1 font-semibold underline">
                  改用手機瀏覽器開啟
                </button>
              </>
            ) : (
              "App 內建瀏覽器無法使用 Google 登入，請點右上角選單，選「用瀏覽器開啟」。"
            )}
          </div>
        )}
        <StatusLine status={status} onLogin={login} />
        {tab === "calc" && <Calculator data={data} update={update} q={q} goLoans={() => go("loans")} />}
        {tab === "trades" && <TradesView data={data} update={update} />}
        {tab === "stats" && <StatsView data={data} />}
        {tab === "loans" && <LoansView data={data} update={update} q={q} />}
        {tab === "settings" && (
          <SettingsView data={data} update={update} status={status} login={login} logout={logout} />
        )}
      </main>
      <nav className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => go(t.id)}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${tab === t.id ? "text-emerald-700" : "text-slate-400"}`}
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                <path d={t.icon} />
              </svg>
              {t.label}
            </button>
          ))}
        </div>
      </nav>
    </>
  );
}
