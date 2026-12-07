"use client";
// Google 登入（Google Identity Services token model）與 Drive／Sheets 存取
// 權限只用 drive.file：App 只能看到、修改它自己建立的檔案。

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_KEY = "stockapp.token";
export const SPREADSHEET_NAME = "股票收支 App 資料";

type TokenResponse = { access_token?: string; expires_in?: number; error?: string };
type TokenClient = { requestAccessToken: (o?: { prompt?: string }) => void };
type GoogleGlobal = {
  accounts: {
    oauth2: {
      initTokenClient: (cfg: {
        client_id: string;
        scope: string;
        callback: (r: TokenResponse) => void;
        error_callback?: (e: { type: string }) => void;
      }) => TokenClient;
      revoke: (token: string, cb?: () => void) => void;
    };
  };
};
declare global {
  interface Window {
    google?: GoogleGlobal;
  }
}

export const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

let scriptPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (window.google?.accounts) return Promise.resolve();
  scriptPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("無法載入 Google 登入元件"));
    document.head.appendChild(s);
  });
  return scriptPromise;
}

export function getStoredToken(): string | null {
  try {
    const raw = sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const { token, exp } = JSON.parse(raw) as { token: string; exp: number };
    return Date.now() < exp - 60_000 ? token : null;
  } catch {
    return null;
  }
}

/** 跳出 Google 登入／授權視窗，必須在使用者點擊時呼叫 */
export async function signIn(): Promise<string> {
  if (!CLIENT_ID) throw new Error("尚未設定 NEXT_PUBLIC_GOOGLE_CLIENT_ID");
  await loadGis();
  return new Promise((resolve, reject) => {
    const client = window.google!.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: (r) => {
        if (r.error || !r.access_token) return reject(new Error(r.error ?? "登入失敗"));
        sessionStorage.setItem(
          TOKEN_KEY,
          JSON.stringify({ token: r.access_token, exp: Date.now() + (r.expires_in ?? 3600) * 1000 }),
        );
        resolve(r.access_token);
      },
      error_callback: (e) => reject(new Error(e.type === "popup_closed" ? "登入視窗已關閉" : "登入失敗")),
    });
    client.requestAccessToken({ prompt: "" });
  });
}

export function signOut() {
  const t = getStoredToken();
  sessionStorage.removeItem(TOKEN_KEY);
  if (t && window.google) window.google.accounts.oauth2.revoke(t);
}

export class AuthExpiredError extends Error {}

async function gfetch<T>(token: string, url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
  if (res.status === 401) {
    sessionStorage.removeItem(TOKEN_KEY);
    throw new AuthExpiredError("登入已過期，請重新登入");
  }
  if (!res.ok) throw new Error(`Google API ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

// ---------- 試算表結構 ----------
// 「設定」：A 欄 key、B 欄 value、C 欄說明
// 「庫存」：A 代號、B 名稱、C 股數、D 備註

export type Holding = { code: string; name: string; shares: number; note: string };
export type Settings = {
  actualBalance: number; // 實際結餘
  settlement: number; // 交割款
  targetBalance: number; // 目標結餘
  feeDiscount: number; // 手續費折扣
  minFee: number; // 最低手續費
};
export type AppData = { settings: Settings; holdings: Holding[]; updatedAt: number };

const SETTING_ROWS: [keyof Settings, string][] = [
  ["actualBalance", "實際結餘"],
  ["settlement", "交割款"],
  ["targetBalance", "目標結餘"],
  ["feeDiscount", "手續費折扣（1＝不打折，0.6＝6 折）"],
  ["minFee", "最低手續費（元）"],
];

const SHEETS = "https://sheets.googleapis.com/v4/spreadsheets";

export async function findOrCreateSpreadsheet(token: string): Promise<string> {
  const q = encodeURIComponent(
    `name='${SPREADSHEET_NAME}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`,
  );
  const list = await gfetch<{ files: { id: string }[] }>(
    token,
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&orderBy=createdTime`,
  );
  if (list.files.length > 0) return list.files[0].id;

  const created = await gfetch<{ spreadsheetId: string }>(token, SHEETS, {
    method: "POST",
    body: JSON.stringify({
      properties: { title: SPREADSHEET_NAME, locale: "zh_TW", timeZone: "Asia/Taipei" },
      sheets: [
        { properties: { title: "設定", gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: "庫存", gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });
  await gfetch(token, `${SHEETS}/${created.spreadsheetId}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: [
        { range: "設定!A1:C1", values: [["key", "value", "說明"]] },
        { range: "庫存!A1:D1", values: [["代號", "名稱", "股數", "備註"]] },
      ],
    }),
  });
  return created.spreadsheetId;
}

/** 讀取雲端資料；試算表還是空的就回傳 null */
export async function loadData(token: string, id: string): Promise<AppData | null> {
  const r = await gfetch<{ valueRanges: { values?: string[][] }[] }>(
    token,
    `${SHEETS}/${id}/values:batchGet?ranges=${encodeURIComponent("設定!A2:B")}&ranges=${encodeURIComponent("庫存!A2:D")}&valueRenderOption=UNFORMATTED_VALUE`,
  );
  const settingRows = r.valueRanges[0]?.values ?? [];
  const holdingRows = r.valueRanges[1]?.values ?? [];
  if (settingRows.length === 0 && holdingRows.length === 0) return null;

  const map = new Map(settingRows.map(([k, v]) => [String(k), Number(v)]));
  const get = (k: keyof Settings, d: number) => (Number.isFinite(map.get(k)) ? map.get(k)! : d);
  return {
    updatedAt: Number(map.get("updatedAt")) || 0,
    settings: {
      actualBalance: get("actualBalance", 0),
      settlement: get("settlement", 0),
      targetBalance: get("targetBalance", 0),
      feeDiscount: get("feeDiscount", 1),
      minFee: get("minFee", 20),
    },
    holdings: holdingRows
      .filter((row) => row[0])
      .map(([code, name, shares, note]) => ({
        code: String(code),
        name: String(name ?? ""),
        shares: Number(shares) || 0,
        note: String(note ?? ""),
      })),
  };
}

export async function saveData(token: string, id: string, data: AppData): Promise<void> {
  await gfetch(token, `${SHEETS}/${id}/values:batchClear`, {
    method: "POST",
    body: JSON.stringify({ ranges: ["設定!A2:C", "庫存!A2:D"] }),
  });
  await gfetch(token, `${SHEETS}/${id}/values:batchUpdate`, {
    method: "POST",
    body: JSON.stringify({
      valueInputOption: "RAW",
      data: [
        {
          range: "設定!A2:C",
          values: [
            ...SETTING_ROWS.map(([k, label]) => [k, data.settings[k], label]),
            ["updatedAt", data.updatedAt, "最後更新時間（程式用，請勿修改）"],
          ],
        },
        {
          range: "庫存!A2:D",
          values: data.holdings.map((h) => [h.code, h.name, h.shares, h.note]),
        },
      ],
    }),
  });
}
