"use client";
// 匯入原本的「貸款股票收支紀錄表.xlsx」
import { newId, type AppData, type EtfHolding, type Holding, type LoanEntry, type Trade } from "./types";

type Cell = string | number | boolean | Date | null;
type Sheet = { sheet: string; data: Cell[][] };

const s = (v: Cell) => (v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v).trim());
const num = (v: Cell) => (typeof v === "number" ? v : Number.parseFloat(s(v).replace(/[,\s]/g, "")) || 0);
const date = (v: Cell) => {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const m = s(v).match(/(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}` : "";
};

export type ImportResult = Pick<AppData, "trades" | "loans" | "etfs" | "holdings"> & {
  actualBalance: number | null;
  settlement: number | null;
};

export async function importWorkbook(file: File): Promise<ImportResult> {
  const { default: readExcelFile } = await import("read-excel-file/browser");
  const sheets = (await readExcelFile(file)) as unknown as Sheet[];
  const find = (name: string) => sheets.find((x) => x.sheet.trim() === name)?.data ?? [];

  // 交易紀錄：日期｜股票名稱｜股票代號｜淨損益｜月份｜備註
  const tx = find("交易紀錄");
  const txHeader = tx.findIndex((r) => s(r[0]) === "日期");
  const trades: Trade[] = tx
    .slice(txHeader + 1)
    .filter((r) => date(r[0]) && (s(r[1]) || s(r[2])))
    .map((r) => ({ id: newId(), date: date(r[0]), name: s(r[1]), code: s(r[2]), pnl: num(r[3]), note: s(r[5]) }));

  // 貸款投資紀錄：收入 A–D、支出 F–I、ETF 持股 K–M
  const loan = find("貸款投資紀錄");
  const lHeader = loan.findIndex((r) => s(r[0]) === "日期");
  const loans: LoanEntry[] = [];
  for (const r of loan.slice(lHeader + 1)) {
    if (num(r[1])) loans.push({ id: newId(), date: date(r[0]), kind: "income", amount: num(r[1]), item: s(r[2]), note: s(r[3]) });
    if (num(r[6])) loans.push({ id: newId(), date: date(r[5]), kind: "expense", amount: num(r[6]), item: s(r[7]), note: s(r[8]) });
  }
  const etfs: EtfHolding[] = [];
  for (const r of loan.slice(1)) {
    const code = s(r[10]);
    if (!/^\d{4}[0-9A-Z]{0,2}$/.test(code)) continue;
    const qty = s(r[11]);
    const shares = /張/.test(qty) ? num(qty.replace("張", "")) * 1000 : num(qty.replace("股", ""));
    etfs.push({ code, name: "", shares, avgPrice: num(r[12]) });
  }

  // 可用金額計算：實際結餘、交割款、庫存股票「名稱（代號）」
  const calc = find("可用金額計算");
  const valueOf = (label: string) => {
    const row = calc.find((r) => s(r[0]) === label);
    return row ? num(row[1]) : null;
  };
  const holdings: Holding[] = [];
  const hStart = calc.findIndex((r) => s(r[0]).startsWith("股票名稱"));
  if (hStart >= 0) {
    for (const r of calc.slice(hStart + 1)) {
      const label = s(r[0]);
      if (label.includes("合計") || label === "可用金額") break;
      const m = label.match(/^(.*?)[（(]\s*([0-9A-Z]{4,6})\s*[）)]/);
      if (m) holdings.push({ name: m[1].trim(), code: m[2], shares: 0, note: "" });
    }
  }

  return { trades, loans, etfs, holdings, actualBalance: valueOf("實際結餘"), settlement: valueOf("交割款") };
}
