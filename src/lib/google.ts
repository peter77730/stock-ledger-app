"use client";
// Google 雲端存取：access token 由 /api/auth/token 用加密 cookie 裡的 refresh token 換來，
// 權限只用 drive.file（App 只能存取自己建立的檔案），再從瀏覽器直接呼叫 Sheets／Drive API。
import { newId, type AppData, type Settings } from "./types";

export const SPREADSHEET_NAME = "股票收支 App 資料";

let cached: { token: string; exp: number } | null = null;

export class NotLoggedInError extends Error {}

export async function getAccessToken(force = false): Promise<string> {
  if (!force && cached && Date.now() < cached.exp - 60_000) return cached.token;
  const res = await fetch("/api/auth/token", { method: "POST", cache: "no-store" });
  if (res.status === 401) {
    cached = null;
    throw new NotLoggedInError("尚未登入");
  }
  const data = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !data.access_token) throw new Error(data.error ?? "無法取得授權");
  cached = { token: data.access_token, exp: Date.now() + (data.expires_in ?? 3600) * 1000 };
  return cached.token;
}

/** LINE、Facebook、Instagram 等 App 內建瀏覽器：Google 不允許在裡面登入 */
export function inAppBrowser(): "line" | "other" | null {
  if (typeof navigator === "undefined") return null;
  const ua = navigator.userAgent;
  if (/\bLine\//i.test(ua)) return "line";
  if (/FBAN|FBAV|Instagram|MicroMessenger|; wv\)/i.test(ua)) return "other";
  return null;
}

/** LINE 支援在網址加 openExternalBrowser=1，改用手機預設瀏覽器開啟 */
export function openInExternalBrowser() {
  const url = new URL(window.location.href);
  url.searchParams.set("openExternalBrowser", "1");
  window.location.href = url.toString();
}

export function signIn() {
  if (inAppBrowser() === "line") return openInExternalBrowser();
  // 這是 API route，要整頁跳轉，不能用 router.push
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = "/api/auth/login";
}

export async function signOut() {
  cached = null;
  await fetch("/api/auth/logout", { method: "POST" });
}

async function gfetch<T>(url: string, init?: RequestInit, retried = false): Promise<T> {
  const token = await getAccessToken(retried);
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
  if (res.status === 401 && !retried) return gfetch<T>(url, init, true);
  if (!res.ok) throw new Error(`Google API ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json() as Promise<T>;
}

// ---------- 試算表結構 ----------
const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

const TABS = {
  設定: ["key", "value", "說明"],
  庫存: ["代號", "名稱", "股數", "備註"],
  交易紀錄: ["日期", "股票名稱", "股票代號", "淨損益（元）", "備註"],
  貸款收支: ["日期", "類型", "金額（元）", "項目", "備註"],
  ETF持股: ["代號", "名稱", "股數", "成交均價"],
} as const;
type TabName = keyof typeof TABS;
const TAB_NAMES = Object.keys(TABS) as TabName[];
const lastCol = (t: TabName) => String.fromCharCode(64 + TABS[t].length);

const SETTING_ROWS: [keyof Settings, string][] = [
  ["actualBalance", "實際結餘"],
  ["settlement", "交割款"],
  ["feeDiscount", "手續費折扣（1＝不打折，0.6＝6 折）"],
  ["minFee", "最低手續費（元）"],
];

export async function findOrCreateSpreadsheet(): Promise<string> {
  const q = encodeURIComponent(
    `name='${SPREADSHEET_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`,
  );
  const list = await gfetch<{ files: { id: string }[] }>(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&orderBy=createdTime`,
  );
  if (list.files.length > 0) return list.files[0].id;

  const created = await gfetch<{ spreadsheetId: string }>(SHEETS, {
    method: "POST",
    body: JSON.stringify({
      properties: { title: SPREADSHEET_NAME, locale: "zh_TW", timeZone: "Asia/Taipei" },
      sheets: [{ properties: { title: "設定" } }],
    }),
  });
  return created.spreadsheetId;
}

/** 補上缺少的分頁與標題列（舊版只有「設定」「庫存」） */
async function ensureTabs(id: string) {
  const meta = await gfetch<{ sheets: { properties: { title: string } }[] }>(
    `${SHEETS}/${id}?fields=sheets.properties.title`,
  );
  const have = new Set(meta.sheets.map((s) => s.properties.title));
  const missing = TAB_NAMES.filter((t) => !have.has(t));
  if (missing.length) {
    await gfetch(`${SHEETS}/${id}:batchUpdate`, {
      method: "POST",
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } },
        })),
      }),
    });
  }
  await gfetch(`${SHEETS}/${id}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: TAB_NAMES.map((t) => ({ range: `${t}!A1:${lastCol(t)}1`, values: [TABS[t]] })),
    }),
  });
}

type Cell = string | number | boolean | undefined;
const str = (v: Cell) => (v === undefined || v === null ? "" : String(v));
/** 日期欄：字串直接用；若在試算表裡被改成日期格式（序號），轉回 yyyy-mm-dd */
const dateStr = (v: Cell) =>
  typeof v === "number" ? new Date(Math.round((v - 25569) * 86400000)).toISOString().slice(0, 10) : str(v);
const n = (v: Cell) => (typeof v === "number" ? v : Number.parseFloat(str(v).replace(/,/g, "")) || 0);

/** 讀取雲端資料；試算表完全是空的就回傳 null */
export async function loadData(id: string): Promise<AppData | null> {
  await ensureTabs(id);
  const qs = TAB_NAMES.map((t) => `ranges=${encodeURIComponent(`${t}!A2:${lastCol(t)}`)}`).join("&");
  const r = await gfetch<{ valueRanges: { values?: Cell[][] }[] }>(
    `${SHEETS}/${id}/values:batchGet?${qs}&valueRenderOption=UNFORMATTED_VALUE`,
  );
  const [settingRows, holdingRows, tradeRows, loanRows, etfRows] = r.valueRanges.map((v) => v.values ?? []);
  if ([settingRows, holdingRows, tradeRows, loanRows, etfRows].every((x) => x.length === 0)) return null;

  const map = new Map(settingRows.map(([k, v]) => [str(k), n(v)]));
  const get = (k: string, d: number) => (map.has(k) ? map.get(k)! : d);
  return {
    updatedAt: get("updatedAt", 0),
    settings: {
      actualBalance: get("actualBalance", 0),
      settlement: get("settlement", 0),
      feeDiscount: get("feeDiscount", 1) || 1,
      minFee: get("minFee", 20),
    },
    holdings: holdingRows
      .filter((x) => str(x[0]))
      .map(([code, name, shares, note]) => ({ code: str(code), name: str(name), shares: n(shares), note: str(note) })),
    trades: tradeRows
      .filter((x) => str(x[0]) || str(x[2]))
      .map(([date, name, code, pnl, note]) => ({
        id: newId(),
        date: dateStr(date),
        name: str(name),
        code: str(code),
        pnl: n(pnl),
        note: str(note),
      })),
    loans: loanRows
      .filter((x) => str(x[0]) || n(x[2]))
      .map(([date, kind, amount, item, note]) => ({
        id: newId(),
        date: dateStr(date),
        kind: str(kind) === "支出" ? ("expense" as const) : ("income" as const),
        amount: n(amount),
        item: str(item),
        note: str(note),
      })),
    etfs: etfRows
      .filter((x) => str(x[0]))
      .map(([code, name, shares, avg]) => ({ code: str(code), name: str(name), shares: n(shares), avgPrice: n(avg) })),
  };
}

export async function saveData(id: string, d: AppData): Promise<void> {
  const rows: Record<TabName, Cell[][]> = {
    設定: [
      ...SETTING_ROWS.map(([k, label]) => [k, d.settings[k], label]),
      ["updatedAt", d.updatedAt, "最後更新時間（程式用，請勿修改）"],
    ],
    庫存: d.holdings.map((h) => [h.code, h.name, h.shares, h.note]),
    交易紀錄: d.trades.map((t) => [t.date, t.name, t.code, t.pnl, t.note]),
    貸款收支: d.loans.map((l) => [l.date, l.kind === "income" ? "收入" : "支出", l.amount, l.item, l.note]),
    ETF持股: d.etfs.map((e) => [e.code, e.name, e.shares, e.avgPrice]),
  };
  await gfetch(`${SHEETS}/${id}/values:batchClear`, {
    method: "POST",
    body: JSON.stringify({ ranges: TAB_NAMES.map((t) => `${t}!A2:${lastCol(t)}`) }),
  });
  await gfetch(`${SHEETS}/${id}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: TAB_NAMES.filter((t) => rows[t].length).map((t) => ({ range: `${t}!A2`, values: rows[t] })),
    }),
  });
}
