import type { LoanEntry, Trade } from "./types";

export type Overview = { total: number; profit: number; loss: number; count: number; wins: number };
export type StockStat = { name: string; code: string; count: number; total: number; wins: number };
export type MonthStat = { month: string; count: number; total: number };

/** 損益總覽 */
export function overview(trades: Trade[]): Overview {
  const o = { total: 0, profit: 0, loss: 0, count: trades.length, wins: 0 };
  for (const t of trades) {
    o.total += t.pnl;
    if (t.pnl > 0) {
      o.profit += t.pnl;
      o.wins++;
    } else o.loss += t.pnl;
  }
  return o;
}

/** 個股統計：依首次交易順序；同名但代號不同分開統計 */
export function byStock(trades: Trade[]): StockStat[] {
  const sorted = [...trades].sort((a, b) => a.date.localeCompare(b.date));
  const map = new Map<string, StockStat>();
  for (const t of sorted) {
    const k = `${t.name}|${t.code}`;
    const s = map.get(k) ?? { name: t.name, code: t.code, count: 0, total: 0, wins: 0 };
    s.count++;
    s.total += t.pnl;
    if (t.pnl > 0) s.wins++;
    map.set(k, s);
  }
  return [...map.values()];
}

/** 每月統計：由新到舊 */
export function byMonth(trades: Trade[]): MonthStat[] {
  const map = new Map<string, MonthStat>();
  for (const t of trades) {
    const m = t.date.slice(0, 7) || "未填日期";
    const s = map.get(m) ?? { month: m, count: 0, total: 0 };
    s.count++;
    s.total += t.pnl;
    map.set(m, s);
  }
  return [...map.values()].sort((a, b) => b.month.localeCompare(a.month));
}

/** 貸款收支：收入合計、支出合計、結餘（＝可用金額的目標結餘） */
export function loanSummary(loans: LoanEntry[]) {
  let income = 0;
  let expense = 0;
  for (const l of loans) {
    if (l.kind === "income") income += l.amount;
    else expense += l.amount;
  }
  return { income, expense, balance: income - expense };
}
