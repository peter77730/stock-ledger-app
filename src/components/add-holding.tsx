"use client";
import { useState } from "react";
import { price as fmtPrice } from "@/lib/format";
import { useStockLookup } from "@/lib/use-stock-lookup";
import { Card, Segmented, btnPrimary, inputCls } from "./ui";

/** 新增庫存：輸入股號自動帶出股名與現價 */
export function AddHolding({ onAdd }: { onAdd: (code: string, name: string, shares: number) => void }) {
  const [code, setCode] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState<"lot" | "share">("lot");
  const { quote, message } = useStockLookup(code);
  const shares = Math.round((Number.parseFloat(qty) || 0) * (unit === "lot" ? 1000 : 1));

  return (
    <Card title="新增庫存">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!quote || shares <= 0) return;
          onAdd(quote.code, quote.name, shares);
          setCode("");
          setQty("");
        }}
      >
        <div className="flex gap-2">
          <input
            className={`${inputCls} w-24 uppercase`}
            placeholder="股號"
            autoCapitalize="characters"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <input
            className={`${inputCls} min-w-0 flex-1 text-right`}
            placeholder="數量"
            inputMode="decimal"
            value={qty}
            onChange={(e) => setQty(e.target.value.replace(/[^\d.]/g, ""))}
          />
          <div className="w-24">
            <Segmented
              value={unit}
              onChange={setUnit}
              options={[
                { value: "lot", label: "張" },
                { value: "share", label: "股" },
              ]}
            />
          </div>
        </div>
        <p className="min-h-5 text-sm text-slate-500">
          {message ?? `${quote!.name}${quote!.price !== null ? `　現價 ${fmtPrice(quote!.price)}` : ""}`}
        </p>
        <button type="submit" disabled={!quote || shares <= 0} className={`${btnPrimary} w-full`}>
          加入庫存
        </button>
      </form>
    </Card>
  );
}
