export type Holding = { code: string; name: string; shares: number; note: string };
export type Trade = { id: string; date: string; name: string; code: string; pnl: number; note: string };
export type LoanEntry = {
  id: string;
  date: string;
  kind: "income" | "expense";
  amount: number;
  item: string;
  note: string;
};
export type EtfHolding = { code: string; name: string; shares: number; avgPrice: number };
export type Settings = {
  actualBalance: number; // 實際結餘
  settlement: number; // 交割款
  feeDiscount: number; // 手續費折扣
  minFee: number; // 最低手續費
};
export type AppData = {
  settings: Settings;
  holdings: Holding[];
  trades: Trade[];
  loans: LoanEntry[];
  etfs: EtfHolding[];
  updatedAt: number;
};

export const EMPTY_DATA: AppData = {
  settings: { actualBalance: 0, settlement: 0, feeDiscount: 1, minFee: 20 },
  holdings: [],
  trades: [],
  loans: [],
  etfs: [],
  updatedAt: 0,
};

export const newId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export function today(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });
}
