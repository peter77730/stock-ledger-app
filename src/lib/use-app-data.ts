"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { NotLoggedInError, findOrCreateSpreadsheet, loadData, saveData, signIn, signOut } from "./google";
import { EMPTY_DATA, type AppData } from "./types";

const DATA_KEY = "stockapp.data.v2";
const SHEET_ID_KEY = "stockapp.sheetId";

export type SyncStatus =
  | { kind: "local" } // 未登入，只存在本機
  | { kind: "connecting" }
  | { kind: "saving" }
  | { kind: "synced"; sheetId: string }
  | { kind: "error"; message: string };

function readLocal(): AppData {
  try {
    const raw = localStorage.getItem(DATA_KEY) ?? localStorage.getItem("stockapp.data"); // 舊版資料
    if (raw) {
      const d = JSON.parse(raw) as Partial<AppData>;
      return { ...EMPTY_DATA, ...d, settings: { ...EMPTY_DATA.settings, ...d.settings } };
    }
  } catch {}
  return EMPTY_DATA;
}

/** 資料先存本機（離線也能用），登入後與 Google 試算表同步，以較新的一方為準 */
export function useAppData() {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>({ kind: "connecting" });
  const sheetId = useRef<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const connect = useCallback(async () => {
    setStatus({ kind: "connecting" });
    try {
      let id = localStorage.getItem(SHEET_ID_KEY);
      let cloud: AppData | null = null;
      if (id) {
        try {
          cloud = await loadData(id);
        } catch (e) {
          if (e instanceof NotLoggedInError) throw e;
          id = null; // 檔案可能被刪掉，重新找或建立
        }
      }
      if (!id) {
        id = await findOrCreateSpreadsheet();
        cloud = await loadData(id);
      }
      localStorage.setItem(SHEET_ID_KEY, id);
      sheetId.current = id;
      const local = readLocal();
      if (cloud && cloud.updatedAt >= local.updatedAt) {
        setData(cloud);
        localStorage.setItem(DATA_KEY, JSON.stringify(cloud));
      } else {
        await saveData(id, local);
      }
      setStatus({ kind: "synced", sheetId: id });
    } catch (e) {
      sheetId.current = null;
      setStatus(
        e instanceof NotLoggedInError
          ? { kind: "local" }
          : { kind: "error", message: e instanceof Error ? e.message : "同步失敗" },
      );
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setData(readLocal());
      setReady(true);
      const err = new URLSearchParams(window.location.search).get("login_error");
      if (err) {
        history.replaceState(null, "", window.location.pathname + window.location.hash);
        setStatus({ kind: "error", message: `登入失敗：${err}` });
        return;
      }
      connect();
    }, 0);
    return () => clearTimeout(t);
  }, [connect]);

  const update = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = { ...fn(prev), updatedAt: Date.now() };
      localStorage.setItem(DATA_KEY, JSON.stringify(next));
      if (sheetId.current) {
        if (saveTimer.current) clearTimeout(saveTimer.current);
        setStatus({ kind: "saving" });
        saveTimer.current = setTimeout(async () => {
          const id = sheetId.current;
          if (!id) return;
          try {
            await saveData(id, next);
            setStatus({ kind: "synced", sheetId: id });
          } catch (e) {
            if (e instanceof NotLoggedInError) {
              sheetId.current = null;
              setStatus({ kind: "local" });
            } else {
              setStatus({ kind: "error", message: e instanceof Error ? e.message : "儲存失敗" });
            }
          }
        }, 1200);
      }
      return next;
    });
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    sheetId.current = null;
    setStatus({ kind: "local" });
  }, []);

  return { data, ready, status, update, login: signIn, logout };
}
