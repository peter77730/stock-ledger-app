"use client";
import type { ReactNode } from "react";
import { money } from "@/lib/format";

export const inputCls =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-base focus:border-emerald-500 focus:outline-none";
export const btnPrimary =
  "rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white disabled:bg-slate-300";

export function Card({ title, action, children, className = "" }: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl bg-white p-4 shadow-sm ${className}`}>
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && <h2 className="font-semibold text-slate-800">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** 損益數字：依台股習慣，獲利紅色、虧損綠色 */
export function Pnl({ value, className = "" }: { value: number; className?: string }) {
  const color = value > 0 ? "text-rose-600" : value < 0 ? "text-emerald-600" : "text-slate-500";
  return (
    <span className={`tabular-nums ${color} ${className}`}>
      {value > 0 ? "+" : ""}
      {money(value)}
    </span>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: {
  value: T;
  options: { value: T; label: string; activeClass?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex overflow-hidden rounded-lg border border-slate-200 text-sm">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 whitespace-nowrap px-3 py-2 ${value === o.value ? (o.activeClass ?? "bg-emerald-600 text-white") : "bg-white text-slate-600"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-lg font-semibold">{children}</div>
    </div>
  );
}
