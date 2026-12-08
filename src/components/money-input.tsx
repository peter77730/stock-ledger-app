"use client";
import { useState } from "react";
import { money, price } from "@/lib/format";

/** 金額輸入框：顯示千分位，編輯時是純數字 */
export function MoneyInput({
  label,
  value,
  onChange,
  hint,
  decimal = false,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
  /** 允許小數（例如手續費折扣 0.6），顯示時不四捨五入成整數 */
  decimal?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex items-center justify-between gap-3 py-3">
      <span className="text-sm text-slate-600">
        {label}
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <input
        inputMode={decimal ? "decimal" : "numeric"}
        className="w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-right text-base tabular-nums focus:border-emerald-500 focus:outline-none"
        value={draft ?? (decimal ? price(value) : money(value))}
        onFocus={(e) => {
          setDraft(value ? String(value) : "");
          // 聚焦時全選，直接輸入就會取代舊數字
          const el = e.currentTarget;
          requestAnimationFrame(() => el.select());
        }}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.-]/g, ""))}
        onBlur={() => {
          const n = Number.parseFloat(draft ?? "");
          onChange(Number.isFinite(n) ? n : 0);
          setDraft(null);
        }}
      />
    </label>
  );
}
