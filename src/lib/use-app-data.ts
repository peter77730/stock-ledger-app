"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  AuthExpiredError,
  CLIENT_ID,
  findOrCreateSpreadsheet,
  getStoredToken,
  loadData,
  saveData,
  signIn,
  signOut,
  type AppData,
} from "./google";

const DATA_KEY = "stockapp.data";
const SHEET_ID_KEY = "stockapp.sheetId";

export const EMPTY_DATA: AppData = {
  settings: { actualBalance: 0, settlement: 0, targetBalance: 0, feeDiscount: 1, minFee: 20 },
  holdings: [],
  updatedAt: 0,
};

export type SyncStatus =
  | { kind: "local" } // 未登入，只存在本機
  | { kind: "connecting" }
  | { kind: "saving" }
  | { kind: "synced"; sheetId: string }
  | { kind: "expired" }
  | { kind: "error"; message: string };

function readLocal(): AppData {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (raw) return { ...EMPTY_DATA, ...(JSON.parse(raw) as AppData) };
  } catch {}
  return EMPTY_DATA;
}

/** 資料先存本機（離線也能用），登入後以 Google 試算表為準並自動同步 */
export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>({ kind: "local" });
  const conn = useRef<{ token: string; sheetId: string } | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(async (token: string) => {
    setStatus({ kind: "connecting" });
    try {
      let sheetId = localStorage.getItem(SHEET_ID_KEY);
      let cloud = null;
      if (sheetId) {
        try {
          cloud = await loadData(token, sheetId);
        } catch (e) {
          if (e instanceof AuthExpiredError) throw e;
          sheetId = null; // 檔案可能被刪掉，重新找或建立
        }
      }
      if (!sheetId) {
        sheetId = await findOrCreateSpreadsheet(token);
        cloud = await loadData(token, sheetId);
      }
      localStorage.setItem(SHEET_ID_KEY, sheetId);
      conn.current = { token, sheetId };
      const local = readLocal();
      if (cloud && cloud.updatedAt >= local.updatedAt) {
        // 雲端比較新：以雲端為準
        setData(cloud);
        localStorage.setItem(DATA_KEY, JSON.stringify(cloud));
      } else if (local.updatedAt > 0 || !cloud) {
        // 本機比較新（例如離線時改過）：推上雲端
        await saveData(token, sheetId, local);
      }
      setStatus({ kind: "synced", sheetId });
    } catch (e) {
      conn.current = null;
      setStatus(
        e instanceof AuthExpiredError
          ? { kind: "expired" }
          : { kind: "error", message: e instanceof Error ? e.message : "同步失敗" },
      );
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setData(readLocal());
      setReady(true);
      const token = getStoredToken();
      if (token) connect(token);
    }, 0);
    return () => clearTimeout(t);
  }, [connect]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = { ...fn(prev), updatedAt: Date.now() };
      localStorage.setItem(DATA_KEY, JSON.stringify(next));
      if (conn.current) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        setStatus({ kind: "saving" });
        saveTimer.current = setTimeout(async () => {
          const c = conn.current;
          if (!c) return;
          try {
            await saveData(c.token, c.sheetId, next);
            setStatus({ kind: "synced", sheetId: c.sheetId });
          } catch (e) {
            if (e instanceof AuthExpiredError) {
              conn.current = null;
              setStatus({ kind: "expired" });
            } else {
              setStatus({ kind: "error", message: e instanceof Error ? e.message : "儲存失敗" });
            }
          }
        }, 1200);
      }
      return next;
    });
  }, []);

  const login = useCallback(async () => {
    try {
      const token = await signIn();
      await connect(token);
    } catch (e) {
      setStatus({ kind: "error", message: e instanceof Error ? e.message : "登入失敗" });
    }
  }, [connect]);

  const logout = useCallback(() => {
    signOut();
    conn.current = null;
    setStatus({ kind: "local" });
  }, []);

  return { data, ready, status, update, login, logout, canLogin: Boolean(CLIENT_ID) };
}
