const nf = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 0 });
const pf = new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 });
export const money = (n: number) => nf.format(Math.round(n));
export const price = (n: number) => pf.format(n);

/** 股數顯示成「2 張 300 股」 */
export function sharesLabel(shares: number): string {
  const lots = Math.floor(shares / 1000);
  const odd = shares % 1000;
  if (lots && odd) return `${lots} 張 ${odd} 股`;
  if (lots) return `${lots} 張`;
  return `${odd} 股`;
}

/** 現在是否為台股盤中（週一到週五 9:00–13:35，台北時間） */
export function isTradingTime(d = new Date()): boolean {
  const tw = new Date(d.toLocaleString("en-US", { timeZone: "Asia/Taipei" }));
  const day = tw.getDay();
  const m = tw.getHours() * 60 + tw.getMinutes();
  return day >= 1 && day <= 5 && m >= 9 * 60 && m <= 13 * 60 + 35;
}
