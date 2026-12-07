"use client";
// 把「貸款」頁的全部資料畫成一張 PNG（用 Canvas 直接繪製，不依賴截圖套件）
import { estimateSell } from "./fees";
import { money, price as fmtPrice, sharesLabel } from "./format";
import type { Quote } from "./quote-types";
import { loanSummary } from "./stats";
import { today, type AppData, type LoanEntry } from "./types";

const W = 1080;
const PAD = 56;
const FONT = '-apple-system, "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif';
const C = {
  bg: "#f1f5f9",
  card: "#ffffff",
  text: "#1e293b",
  sub: "#64748b",
  line: "#e2e8f0",
  brand: "#047857",
  up: "#e11d48", // 獲利紅
  down: "#059669", // 虧損綠
};

type Row = { left: string; leftSub?: string; right: string; rightSub?: string; rightColor?: string };
type Block =
  | { kind: "title"; text: string; sub: string }
  | { kind: "stats"; items: { label: string; value: string; color?: string }[] }
  | { kind: "list"; title: string; total: string; rows: Row[]; empty: string };

const ROW_H = 92;
const HEAD_H = 88;

function blockHeight(b: Block) {
  if (b.kind === "title") return 150;
  if (b.kind === "stats") return 170;
  return HEAD_H + Math.max(1, b.rows.length) * ROW_H + 24;
}

function loanRows(list: LoanEntry[], color?: string): Row[] {
  return [...list]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((l) => ({ left: l.item, leftSub: [l.date, l.note].filter(Boolean).join("　"), right: money(l.amount), rightColor: color }));
}

export function buildLoanReport(data: AppData, quotes: Record<string, Quote>): HTMLCanvasElement {
  const s = loanSummary(data.loans);
  const etfRows: Row[] = data.etfs.map((e) => {
    const p = quotes[e.code]?.price ?? null;
    const est = p !== null ? estimateSell(e.code, p, e.shares, data.settings) : null;
    const cost = Math.round(e.avgPrice * e.shares);
    const pnl = est ? est.net - cost : null;
    return {
      left: quotes[e.code]?.name || e.name ? `${quotes[e.code]?.name || e.name}  ${e.code}` : e.code,
      leftSub: `${sharesLabel(e.shares)}　均價 ${fmtPrice(e.avgPrice)}${p !== null ? `　現價 ${fmtPrice(p)}` : ""}`,
      right: pnl === null ? "—" : `${pnl > 0 ? "+" : ""}${money(pnl)}`,
      rightColor: pnl === null ? C.sub : pnl > 0 ? C.up : pnl < 0 ? C.down : C.sub,
      rightSub: est ? `市值 ${money(est.gross)}` : `成本 ${money(cost)}`,
    };
  });
  const etfPnl = data.etfs.reduce((sum, e) => {
    const p = quotes[e.code]?.price;
    return p == null ? sum : sum + estimateSell(e.code, p, e.shares, data.settings).net - Math.round(e.avgPrice * e.shares);
  }, 0);

  const blocks: Block[] = [
    { kind: "title", text: "貸款投資紀錄", sub: `匯出日期 ${today()}` },
    {
      kind: "stats",
      items: [
        { label: "收入合計", value: money(s.income), color: C.up },
        { label: "支出合計", value: money(s.expense) },
        { label: "結餘", value: money(s.balance) },
      ],
    },
    { kind: "list", title: "ETF 持股（損益已扣賣出費稅）", total: data.etfs.some((e) => quotes[e.code]?.price != null) ? `${etfPnl > 0 ? "+" : ""}${money(etfPnl)}` : "—", rows: etfRows, empty: "沒有持股" },
    { kind: "list", title: "收入明細", total: `+${money(s.income)}`, rows: loanRows(data.loans.filter((l) => l.kind === "income"), C.up), empty: "沒有紀錄" },
    { kind: "list", title: "支出明細", total: `−${money(s.expense)}`, rows: loanRows(data.loans.filter((l) => l.kind === "expense")), empty: "沒有紀錄" },
  ];

  const GAP = 32;
  const H = PAD * 2 + blocks.reduce((h, b) => h + blockHeight(b) + GAP, 0);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.textBaseline = "middle";

  const text = (t: string, x: number, y: number, size: number, color: string, opts: { bold?: boolean; align?: CanvasTextAlign; maxWidth?: number } = {}) => {
    ctx.font = `${opts.bold ? "600 " : ""}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = opts.align ?? "left";
    ctx.fillText(t, x, y, opts.maxWidth);
  };
  const card = (x: number, y: number, w: number, h: number, color = C.card) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 28);
    ctx.fill();
  };

  let y = PAD;
  const inner = W - PAD * 2;
  for (const b of blocks) {
    const h = blockHeight(b);
    if (b.kind === "title") {
      card(PAD, y, inner, h, C.brand);
      text(b.text, PAD + 40, y + 60, 48, "#fff", { bold: true });
      text(b.sub, PAD + 40, y + 112, 26, "rgba(255,255,255,.8)");
    } else if (b.kind === "stats") {
      card(PAD, y, inner, h);
      const cw = (inner - 40 * 2 - 24 * 2) / 3;
      b.items.forEach((it, i) => {
        const x = PAD + 40 + i * (cw + 24);
        card(x, y + 28, cw, h - 56, "#f8fafc");
        text(it.label, x + 24, y + 64, 24, C.sub);
        text(it.value, x + 24, y + 112, 36, it.color ?? C.text, { bold: true, maxWidth: cw - 48 });
      });
    } else {
      card(PAD, y, inner, h);
      text(b.title, PAD + 40, y + 52, 32, C.text, { bold: true });
      text(b.total, W - PAD - 40, y + 52, 30, b.title === "收入明細" ? C.up : C.text, { bold: true, align: "right" });
      let ry = y + HEAD_H;
      if (b.rows.length === 0) text(b.empty, PAD + 40, ry + ROW_H / 2, 26, C.sub);
      b.rows.forEach((r, i) => {
        if (i > 0) {
          ctx.fillStyle = C.line;
          ctx.fillRect(PAD + 40, ry, inner - 80, 2);
        }
        const hasSub = Boolean(r.leftSub);
        text(r.left, PAD + 40, ry + (hasSub ? 32 : ROW_H / 2), 30, C.text, { maxWidth: inner * 0.6 });
        if (hasSub) text(r.leftSub!, PAD + 40, ry + 66, 22, C.sub, { maxWidth: inner * 0.62 });
        text(r.right, W - PAD - 40, ry + (r.rightSub ? 32 : ROW_H / 2), 30, r.rightColor ?? C.text, { bold: true, align: "right" });
        if (r.rightSub) text(r.rightSub, W - PAD - 40, ry + 66, 22, C.sub, { align: "right" });
        ry += ROW_H;
      });
    }
    y += h + GAP;
  }
  return canvas;
}

/** 手機上優先用分享面板（可直接存到相簿），不支援就下載檔案 */
export async function exportLoanPng(data: AppData, quotes: Record<string, Quote>) {
  const canvas = buildLoanReport(data, quotes);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("無法產生圖片"))), "image/png"),
  );
  const filename = `貸款投資紀錄_${today()}.png`;
  const file = new File([blob], filename, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "貸款投資紀錄" });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
