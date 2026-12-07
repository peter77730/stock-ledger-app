"use client";
import { useState } from "react";
import { money } from "@/lib/format";

/** 金額輸入框：顯示千分位，編輯時是純數字 */
export function MoneyInput({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <label className="flex items-center justify-between gap-3 py-3">
      <span className="text-sm text-slate-600">
        {label}
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <input
        inputMode="numeric"
        className="w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-right text-base tabular-nums focus:border-emerald-500 focus:outline-none"
        value={draft ?? money(value)}
        onFocus={() => setDraft(value ? String(value) : "")}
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
